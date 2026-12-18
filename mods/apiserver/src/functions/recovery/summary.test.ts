import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRecoverySummary } from "./summary.js";
import { readClient, world } from "./fakeDb.js";

const OCT = { from: "2026-10-01", to: "2026-10-31" };

const NOV = { from: "2026-11-01", to: "2026-11-30" };

// Santo Domingo is UTC-4: 15:00Z is 11:00 local on the same day.
const at = (day: string, time = "15:00:00Z") => `${day}T${time}`;

describe("recovery.summary", () => {
  it("counts each payment on its own date: a payoff adds only what was paid", async () => {
    // One installment of 5,000: 2,000 paid in October, the rest in November with PAID_OFF.
    const w = world();
    const acc = w.account("p1", "LN-1", { termsAmount: 5000, missedInstallments: 1 });
    w.payment(acc, { date: "2026-10-10", amount: 2000 });
    w.payment(acc, { date: "2026-11-05", amount: 3000 });
    const summary = createRecoverySummary(w.client() as never, "ws");
    const october = await summary(OCT);
    const november = await summary(NOV);
    assert.equal(october.recovered + october.withoutGestion, 2000);
    assert.equal(november.recovered + november.withoutGestion, 3000);
  });

  it("reads no estimate: without payments the period is empty", async () => {
    // The fake client throws on any read of the old Recovery table.
    const w = world();
    w.account("p1", "LN-1");
    const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.deepEqual(result, {
      recovered: 0,
      count: 0,
      withoutGestion: 0,
      withoutGestionCount: 0,
      pendingExits: 0,
      currency: "DOP",
      averageAssignedPrincipal: null,
      accountsWithoutPrincipal: null,
      collectionRate: null,
      knownDays: null,
      periodDays: null
    });
  });

  it("counts October 31 in October and November 1 in November", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    w.payment(acc, { date: "2026-10-31", amount: 1000 });
    w.payment(acc, { date: "2026-11-01", amount: 500 });
    const summary = createRecoverySummary(w.client() as never, "ws");
    assert.equal((await summary(OCT)).withoutGestion, 1000);
    assert.equal((await summary(NOV)).withoutGestion, 500);
  });

  it("follows a corrected amount and leaves out a voided payment", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    w.payment(acc, { date: "2026-10-10", amount: 1800, updatedAt: new Date() });
    w.payment(acc, { date: "2026-10-12", amount: 900, voidedAt: new Date() });
    const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.equal(result.withoutGestion, 1800);
    assert.equal(result.withoutGestionCount, 1);
  });

  it("counts a console payment only until a client payment of the same stay arrives", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    const other = w.account("p1", "LN-2");
    w.payment(acc, { date: "2026-10-20", amount: 12600, source: "CONSOLE" });
    w.payment(other, { date: "2026-10-20", amount: 700, source: "CONSOLE" });
    const before = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.equal(before.withoutGestion, 13300);

    w.payment(acc, { date: "2026-10-18", amount: 12000 });
    const after = await createRecoverySummary(
      w.client() as never,
      "ws"
    )({ ...OCT, portfolioId: "p1" });
    assert.equal(after.withoutGestion, 12700);
    assert.equal(after.withoutGestionCount, 2);
  });

  it("keeps a console payment when the client payment belongs to an earlier stay", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1", {
      exits: [
        {
          reason: "PAID_OFF",
          exitedAt: new Date(at("2026-10-05")),
          reenteredAt: new Date(at("2026-10-15"))
        }
      ]
    });
    w.payment(acc, { date: "2026-10-03", amount: 400 });
    w.payment(acc, { date: "2026-10-20", amount: 900, source: "CONSOLE" });
    const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.equal(result.withoutGestion, 1300);
  });

  it("counts a payment two portfolios of one client hold in each, and once in the workspace", async () => {
    const w = world();
    w.portfolio("p1", "client-1");
    w.portfolio("p2", "client-1");
    const a1 = w.account("p1", "LN-1");
    const a2 = w.account("p2", "LN-1");
    w.payment(a1, { date: "2026-10-10", amount: 1500, paymentId: "RC-1" });
    w.payment(a2, { date: "2026-10-10", amount: 1500, paymentId: "RC-1" });
    w.gestion(a1, { contactedAt: at("2026-10-08") });
    const summary = createRecoverySummary(w.client() as never, "ws");
    assert.equal((await summary({ ...OCT, portfolioId: "p1" })).recovered, 1500);
    assert.equal((await summary({ ...OCT, portfolioId: "p2" })).recovered, 1500);
    const workspace = await summary(OCT);
    assert.equal(workspace.recovered, 1500);
    assert.equal(workspace.count, 1);
  });

  it("counts the same paymentId of two clients twice", async () => {
    const w = world();
    w.portfolio("p1", "client-1");
    w.portfolio("p2", "client-2");
    w.payment(w.account("p1", "LN-1"), { date: "2026-10-10", amount: 100, paymentId: "RC-1" });
    w.payment(w.account("p2", "LN-1"), { date: "2026-10-10", amount: 100, paymentId: "RC-1" });
    const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.equal(result.withoutGestionCount, 2);
  });

  it("ignores another workspace's payments", async () => {
    const w = world();
    w.portfolio("p9", "client-1", "other-ws");
    w.payment(w.account("p9", "LN-1"), { date: "2026-10-10", amount: 100 });
    const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
    assert.equal(result.withoutGestionCount, 0);
  });

  it("counts the open UNKNOWN exits", async () => {
    const exit = (fields: Record<string, unknown>) => ({
      portfolioId: "p1",
      reason: "UNKNOWN",
      reenteredAt: null,
      exitedAt: new Date(),
      portfolioAccount: { portfolio: { workspaceRef: "ws" } },
      ...fields
    });
    const client = readClient({
      exits: [exit({}), exit({ reason: "CAUGHT_UP" }), exit({ reenteredAt: new Date() })]
    });
    const result = await createRecoverySummary(client as never, "ws")(OCT);
    assert.equal(result.pendingExits, 1);
  });

  describe("con gestión", () => {
    const PAY = "2026-10-10";
    const withGestion = async (
      arrange: (w: ReturnType<typeof world>, acc: Record<string, unknown>) => void
    ) => {
      const w = world();
      const acc = w.account("p1", "LN-1");
      w.payment(acc, { date: PAY, amount: 1000 });
      arrange(w, acc);
      const result = await createRecoverySummary(w.client() as never, "ws")(OCT);
      assert.equal(result.recovered + result.withoutGestion, 1000);
      return result.count === 1;
    };

    it("a failed call 1 day before is sin gestión", async () => {
      const result = await withGestion((w, acc) =>
        w.gestion(acc, { contactedAt: at("2026-10-09"), delivery: "FAILED" })
      );
      assert.equal(result, false);
    });

    it("a gestión still in flight is sin gestión", async () => {
      const result = await withGestion((w, acc) =>
        w.gestion(acc, { contactedAt: at("2026-10-09"), delivery: "DISPATCHED" })
      );
      assert.equal(result, false);
    });

    it("a delivered contact on the payment's day is con gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => w.gestion(acc, { contactedAt: at("2026-10-10") })),
        true
      );
    });

    it("a delivered contact exactly 7 days before is con gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => w.gestion(acc, { contactedAt: at("2026-10-03") })),
        true
      );
    });

    it("a delivered contact 8 days before is sin gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => w.gestion(acc, { contactedAt: at("2026-10-02") })),
        false
      );
    });

    it("reads the days in the workspace's timezone", async () => {
      // 02:00Z on Oct 3 is 22:00 on Oct 2 in Santo Domingo: 8 days before.
      assert.equal(
        await withGestion((w, acc) =>
          w.gestion(acc, { contactedAt: at("2026-10-03", "02:00:00Z") })
        ),
        false
      );
    });

    it("a contact after the payment's day is sin gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => w.gestion(acc, { contactedAt: at("2026-10-11") })),
        false
      );
    });

    it("a promise due 3 days before the payment is con gestión, whatever its status", async () => {
      assert.equal(
        await withGestion((w, acc) => {
          const log = w.gestion(acc, { contactedAt: at("2026-09-20"), outcome: "PAYMENT_PROMISE" });
          w.promise(log, { dueDate: "2026-10-07", status: "EXPIRED" });
        }),
        true
      );
    });

    it("a promise due 4 days before the payment is sin gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => {
          const log = w.gestion(acc, { contactedAt: at("2026-09-20"), outcome: "PAYMENT_PROMISE" });
          w.promise(log, { dueDate: "2026-10-06" });
        }),
        false
      );
    });

    it("a payment before the promise's due date is con gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => {
          const log = w.gestion(acc, { contactedAt: at("2026-09-20"), outcome: "PAYMENT_PROMISE" });
          w.promise(log, { dueDate: "2026-10-25", status: "MET" });
        }),
        true
      );
    });

    it("a promise recorded after the payment is sin gestión", async () => {
      assert.equal(
        await withGestion((w, acc) => {
          const log = w.gestion(acc, { contactedAt: at("2026-10-12"), outcome: "PAYMENT_PROMISE" });
          w.promise(log, { dueDate: "2026-10-15" });
        }),
        false
      );
    });

    it("a delivered gestión in another portfolio of the same client counts", async () => {
      assert.equal(
        await withGestion((w) => {
          w.portfolio("p2", "client-1");
          w.gestion(w.account("p2", "LN-1"), { contactedAt: at("2026-10-08") });
        }),
        true
      );
    });

    it("a delivered gestión in a portfolio of another client does not", async () => {
      assert.equal(
        await withGestion((w) => {
          w.portfolio("p3", "client-2");
          w.gestion(w.account("p3", "LN-1"), { contactedAt: at("2026-10-08") });
        }),
        false
      );
    });

    it("a gestión of another loan does not count", async () => {
      assert.equal(
        await withGestion((w) =>
          w.gestion(w.account("p1", "LN-2"), { contactedAt: at("2026-10-08") })
        ),
        false
      );
    });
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
  describe("collection rate", () => {
    const day = (date: string, assignedPrincipal: number | null) => ({
      portfolioId: "p1",
      portfolio: { workspaceRef: "ws" },
      day: new Date(`${date}T00:00:00Z`),
      assignedPrincipal
    });

    it("collection rate uses known days only", async () => {
      // 10 days at 100,000, then an unknown total for the rest of October.
      const w = world();
      const acc = w.account("p1", "LN-1");
      w.payment(acc, { date: "2026-10-05", amount: 13190 });
      w.payment(acc, { date: "2026-10-20", amount: 26810 });
      const dailyPrincipals = [day("2026-10-01", 100000), day("2026-10-11", null)];
      const result = await createRecoverySummary(
        w.client({ dailyPrincipals }) as never,
        "ws"
      )({ ...OCT, portfolioId: "p1" });
      assert.equal(result.recovered + result.withoutGestion, 40000);
      assert.equal(result.collectionRate, 0.1319);
      assert.equal(result.knownDays, 10);
      assert.equal(result.periodDays, 31);
    });

    it("counts payments with and without gestión, and exceeds 1 above the principal", async () => {
      const w = world();
      const acc = w.account("p1", "LN-1");
      w.gestion(acc, { contactedAt: at("2026-10-09") });
      w.payment(acc, { date: "2026-10-10", amount: 6000 });
      w.payment(acc, { date: "2026-10-25", amount: 3000 });
      const summary = (principal: number) =>
        createRecoverySummary(
          w.client({ dailyPrincipals: [day("2026-09-30", principal)] }) as never,
          "ws"
        )({ ...OCT, portfolioId: "p1" });
      const result = await summary(90000);
      assert.equal(result.recovered, 6000);
      assert.equal(result.withoutGestion, 3000);
      assert.equal(result.collectionRate, 0.1);
      assert.equal(result.knownDays, 31);
      assert.equal((await summary(4500)).collectionRate, 2);
    });

    it("0 with principal and no payments", async () => {
      const w = world();
      const result = await createRecoverySummary(
        w.client({ dailyPrincipals: [day("2026-10-01", 90000)] }) as never,
        "ws"
      )({ ...OCT, portfolioId: "p1" });
      assert.equal(result.collectionRate, 0);
    });

    it("null when no day is known, or the average is 0", async () => {
      const w = world();
      const acc = w.account("p1", "LN-1");
      w.payment(acc, { date: "2026-10-10", amount: 900 });
      const rate = async (dailyPrincipals: ReturnType<typeof day>[]) =>
        createRecoverySummary(
          w.client({ dailyPrincipals }) as never,
          "ws"
        )({ ...OCT, portfolioId: "p1" });
      const unknown = await rate([day("2026-11-01", 500)]);
      assert.equal(unknown.collectionRate, null);
      assert.equal(unknown.knownDays, 0);
      assert.equal(unknown.periodDays, 31);
      assert.equal((await rate([day("2026-10-01", 0)])).collectionRate, null);
    });

    it("counts the period's days up to today", async (t) => {
      t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-03T01:00:00Z") });
      // 21:00 on Oct 2 in Santo Domingo.
      const w = world();
      const result = await createRecoverySummary(
        w.client({ dailyPrincipals: [day("2026-10-02", 1000)] }) as never,
        "ws"
      )({ ...OCT, portfolioId: "p1" });
      assert.equal(result.knownDays, 1);
      assert.equal(result.periodDays, 2);
    });

    it("null without portfolioId", async () => {
      const w = world();
      const acc = w.account("p1", "LN-1");
      w.payment(acc, { date: "2026-10-10", amount: 900 });
      const result = await createRecoverySummary(
        w.client({ dailyPrincipals: [day("2026-10-01", 1000)] }) as never,
        "ws"
      )(OCT);
      assert.equal(result.collectionRate, null);
      assert.equal(result.knownDays, null);
      assert.equal(result.periodDays, null);
    });
  });
});
