import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRecoverySummary } from "./summary.js";
import { readClient, recovery } from "./fakeDb.js";

const OCT = { from: "2026-10-01", to: "2026-10-31" };

describe("recovery.summary", () => {
  it("splits recoveries in the period by gestión and ignores those outside it", async () => {
    const client = readClient({
      recoveries: [
        recovery({ amount: 3000 }),
        recovery({ amount: 1500 }),
        recovery({ amount: 800, hasGestion: false }),
        recovery({ amount: 9999, detectedAt: new Date("2026-09-20T12:00:00Z") }),
        recovery({ amount: 9999, portfolio: { workspaceRef: "other-ws" } })
      ],
      exits: [
        {
          portfolioId: "p1",
          reason: "UNKNOWN",
          reenteredAt: null,
          exitedAt: new Date(),
          portfolioAccount: { portfolio: { workspaceRef: "ws" } }
        },
        {
          portfolioId: "p1",
          reason: "CAUGHT_UP",
          reenteredAt: null,
          exitedAt: new Date(),
          portfolioAccount: { portfolio: { workspaceRef: "ws" } }
        },
        {
          portfolioId: "p1",
          reason: "UNKNOWN",
          reenteredAt: new Date(),
          exitedAt: new Date(),
          portfolioAccount: { portfolio: { workspaceRef: "ws" } }
        }
      ]
    });
    const result = await createRecoverySummary(client as never, "ws")(OCT);
    assert.deepEqual(result, {
      recovered: 4500,
      count: 2,
      withoutGestion: 800,
      withoutGestionCount: 1,
      pendingExits: 1,
      currency: "DOP",
      averageAssignedPrincipal: null,
      accountsWithoutPrincipal: null
    });
  });

  it("returns zeros for an empty period", async () => {
    const result = await createRecoverySummary(readClient({}) as never, "ws")(OCT);
    assert.deepEqual(result, {
      recovered: 0,
      count: 0,
      withoutGestion: 0,
      withoutGestionCount: 0,
      pendingExits: 0,
      currency: "DOP",
      averageAssignedPrincipal: null,
      accountsWithoutPrincipal: null
    });
  });

  it("puts 23:30 on Oct 31 in Santo Domingo inside October, not November", async () => {
    // 2026-10-31T23:30 America/Santo_Domingo (UTC-4) is 2026-11-01T03:30Z.
    const client = readClient({
      recoveries: [recovery({ amount: 700, detectedAt: new Date("2026-11-01T03:30:00Z") })]
    });
    const october = await createRecoverySummary(client as never, "ws")(OCT);
    const november = await createRecoverySummary(
      client as never,
      "ws"
    )({
      from: "2026-11-01",
      to: "2026-11-30"
    });
    assert.equal(october.recovered, 700);
    assert.equal(november.recovered, 0);
  });

  it("filters by portfolio", async () => {
    const client = readClient({
      recoveries: [recovery({ amount: 100 }), recovery({ amount: 200, portfolioId: "p2" })]
    });
    const result = await createRecoverySummary(
      client as never,
      "ws"
    )({ ...OCT, portfolioId: "p2" });
    assert.equal(result.recovered, 200);
  });

  describe("average assigned principal", () => {
    const day = (date: string, assignedPrincipal: number | null, portfolioId = "p1") => ({
      portfolioId,
      portfolio: { workspaceRef: "ws" },
      day: new Date(`${date}T00:00:00Z`),
      assignedPrincipal
    });
    const summary = (
      seed: Parameters<typeof readClient>[0],
      from: string,
      to: string,
      portfolioId: string | undefined = "p1"
    ) =>
      createRecoverySummary(
        readClient(seed) as never,
        "ws"
      )({
        from,
        to,
        ...(portfolioId ? { portfolioId } : {})
      });

    it("averages days without a sync at the last known total", async () => {
      const dailyPrincipals = [day("2026-10-04", 400), day("2026-10-01", 100)];
      const result = await summary({ dailyPrincipals }, "2026-10-01", "2026-10-04");
      assert.equal(result.averageAssignedPrincipal, 175);
    });

    it("starts from the last total before the period, and ignores later ones", async () => {
      const dailyPrincipals = [
        day("2026-09-28", 100),
        day("2026-10-02", 300),
        day("2026-10-03", 9999),
        day("2026-10-01", 9999, "p2")
      ];
      const result = await summary({ dailyPrincipals }, "2026-10-01", "2026-10-02");
      assert.equal(result.averageAssignedPrincipal, 200);
    });

    it("leaves out days before the first row and days whose latest row is null", async () => {
      const dailyPrincipals = [
        day("2026-10-03", 100),
        day("2026-10-04", null),
        day("2026-10-06", 300)
      ];
      const result = await summary({ dailyPrincipals }, "2026-10-01", "2026-10-06");
      assert.equal(result.averageAssignedPrincipal, 200);
    });

    it("stops at today", async (t) => {
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-03T01:00:00Z") });
      // 21:00 on Oct 2 in Santo Domingo: two days, not the whole month.
      const dailyPrincipals = [day("2026-10-01", 100), day("2026-10-02", 400)];
      const result = await summary({ dailyPrincipals }, "2026-10-01", "2026-10-31");
      assert.equal(result.averageAssignedPrincipal, 250);
    });

    it("null without known days", async () => {
      const dailyPrincipals = [day("2026-10-02", null), day("2026-11-01", 500)];
      const result = await summary({ dailyPrincipals }, "2026-10-01", "2026-10-31");
      assert.equal(result.averageAssignedPrincipal, null);
    });

    it("null without portfolioId", async () => {
      const dailyPrincipals = [day("2026-10-01", 100)];
      const result = await createRecoverySummary(
        readClient({ dailyPrincipals }) as never,
        "ws"
      )(OCT);
      assert.equal(result.averageAssignedPrincipal, null);
      assert.equal(result.accountsWithoutPrincipal, null);
    });

    it("counts the portfolio's active accounts without outstandingPrincipal", async () => {
      const acc = (fields: Record<string, unknown>) => ({
        portfolioId: "p1",
        portfolio: { workspaceRef: "ws" },
        archivedAt: null,
        outstandingPrincipal: null,
        ...fields
      });
      const accounts = [
        acc({}),
        acc({ outstandingPrincipal: 0 }),
        acc({ archivedAt: new Date() }),
        acc({ portfolioId: "p2" })
      ];
      const result = await summary({ accounts }, "2026-10-01", "2026-10-31");
      assert.equal(result.accountsWithoutPrincipal, 1);
    });
  });
});
