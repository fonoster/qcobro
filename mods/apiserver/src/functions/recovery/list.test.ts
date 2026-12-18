import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRecoveryList } from "./list.js";
import { createRecoverySummary } from "./summary.js";
import { world } from "./fakeDb.js";

const OCT = { from: "2026-10-01", to: "2026-10-31" };
const at = (day: string) => `${day}T15:00:00Z`;

describe("recovery.list", () => {
  it("lists the period's payments newest first, with the account and the gestión behind each", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1", { fullName: "Ana Pérez" });
    const older = w.payment(acc, { date: "2026-10-05", amount: 300, paymentId: "RC-1" });
    const newer = w.payment(acc, { date: "2026-10-20", amount: 500, paymentId: "RC-2" });
    w.payment(acc, { date: "2026-09-30", amount: 999 });
    const log = w.gestion(acc, {
      contactedAt: at("2026-10-18"),
      agentType: "SMS",
      campaignId: "c1",
      campaign: { name: "Recordatorio" }
    });

    const result = await createRecoveryList(w.client() as never, "ws")(OCT);
    assert.equal(result.total, 2);
    assert.deepEqual(
      result.items.map((i) => i.id),
      [newer.id, older.id]
    );
    assert.deepEqual(result.items[0], {
      id: newer.id,
      portfolioId: "p1",
      portfolioAccountId: acc.id,
      externalId: "LN-1",
      fullName: "Ana Pérez",
      paymentId: "RC-2",
      date: "2026-10-20",
      amount: 500,
      source: "CLIENT",
      counted: true,
      context: {
        hasGestion: true,
        touches: 1,
        activeCampaigns: [{ id: "c1", name: "Recordatorio" }],
        lastTouch: {
          contactLogId: log.id,
          agentType: "SMS",
          delivery: "DELIVERED",
          path: "ENGAGED",
          outcome: null,
          contactedAt: "2026-10-18T15:00:00.000Z"
        },
        daysSinceLastTouch: 2
      }
    });
    assert.equal(result.items[1]!.context.hasGestion, false);
    assert.equal(result.items[1]!.context.lastTouch, null);
  });

  it("shows a console payment a client payment replaced with counted: false", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    const consolePayment = w.payment(acc, {
      date: "2026-10-20",
      amount: 12600,
      source: "CONSOLE",
      paymentId: "console-1"
    });
    w.payment(acc, { date: "2026-10-21", amount: 12000 });
    const client = w.client();

    const list = await createRecoveryList(client as never, "ws")({ ...OCT, portfolioId: "p1" });
    const shown = list.items.find((i) => i.id === consolePayment.id)!;
    assert.equal(shown.source, "CONSOLE");
    assert.equal(shown.counted, false);
    const summary = await createRecoverySummary(
      client as never,
      "ws"
    )({ ...OCT, portfolioId: "p1" });
    assert.equal(summary.withoutGestion, 12000);
  });

  it("filters by gestión, and pages", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    w.payment(acc, { date: "2026-10-10", amount: 100 });
    w.payment(acc, { date: "2026-10-11", amount: 200 });
    w.payment(w.account("p1", "LN-2"), { date: "2026-10-12", amount: 300 });
    w.gestion(acc, { contactedAt: at("2026-10-09") });
    const list = createRecoveryList(w.client() as never, "ws");

    assert.equal((await list({ ...OCT, hasGestion: true })).total, 2);
    assert.equal((await list({ ...OCT, hasGestion: false })).total, 1);
    const page = await list({ ...OCT, limit: 1, offset: 1 });
    assert.equal(page.items.length, 1);
    assert.equal(page.items[0]!.amount, 200);
    assert.equal(page.total, 3);
  });

  it("adds up to the summary: counted items, each client's copies taken once", async () => {
    const w = world();
    w.portfolio("p1", "client-1");
    w.portfolio("p2", "client-1");
    w.portfolio("p3", "client-2");
    const a1 = w.account("p1", "LN-1");
    const a2 = w.account("p2", "LN-1");
    const a3 = w.account("p3", "LN-9");
    w.payment(a1, { date: "2026-10-10", amount: 1500, paymentId: "RC-1" });
    w.payment(a2, { date: "2026-10-10", amount: 1500, paymentId: "RC-1" });
    w.payment(a1, { date: "2026-10-12", amount: 800, paymentId: "console-7", source: "CONSOLE" });
    w.payment(a1, { date: "2026-10-14", amount: 700, paymentId: "RC-2" });
    w.payment(a3, { date: "2026-10-15", amount: 400, paymentId: "RC-1" });
    w.gestion(a2, { contactedAt: at("2026-10-09") });
    const client = w.client();

    const list = await createRecoveryList(client as never, "ws")({ ...OCT, limit: 200 });
    const seen = new Set<string>();
    let sum = 0;
    for (const item of list.items.filter((i) => i.counted)) {
      const clientId = item.portfolioId === "p3" ? "client-2" : "client-1";
      const key = `${clientId}|${item.externalId}|${item.paymentId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sum += item.amount;
    }
    const summary = await createRecoverySummary(client as never, "ws")(OCT);
    assert.equal(sum, 2600);
    assert.equal(summary.recovered + summary.withoutGestion, sum);
    assert.equal(summary.recovered, 2200);
  });
});
