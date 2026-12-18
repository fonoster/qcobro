import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRecoveryBreakdown } from "./breakdown.js";
import { createRecoverySummary } from "./summary.js";
import { world } from "./fakeDb.js";

const OCT = { from: "2026-10-01", to: "2026-10-31" };
const at = (day: string) => `${day}T15:00:00Z`;
const mora = { campaignId: "c1", campaign: { name: "Mora 8-30 · Voz IA" } };
const sms = { campaignId: "c2", campaign: { name: "Recordatorio SMS" }, agentType: "SMS" };

describe("recovery.breakdown", () => {
  it("credits a payment to the last counting gestión only, so every dimension adds up", async () => {
    const w = world();
    const a1 = w.account("p1", "LN-1");
    const a2 = w.account("p1", "LN-2");
    const a3 = w.account("p1", "LN-3");
    w.payment(a1, { date: "2026-10-10", amount: 3000 });
    w.gestion(a1, { contactedAt: at("2026-10-05"), ...mora, outcome: "PAYMENT_PROMISE" });
    w.gestion(a1, { contactedAt: at("2026-10-09"), ...sms });
    w.payment(a2, { date: "2026-10-10", amount: 1000 });
    w.gestion(a2, { contactedAt: at("2026-10-10"), ...mora, outcome: "PAYMENT_PROMISE" });
    w.payment(a3, { date: "2026-10-10", amount: 800 });
    const client = w.client();

    const { recovered } = await createRecoverySummary(client as never, "ws")(OCT);
    assert.equal(recovered, 4000);
    for (const by of ["CAMPAIGN", "CHANNEL", "OUTCOME", "DAYS_SINCE_TOUCH"] as const) {
      const result = await createRecoveryBreakdown(client as never, "ws")({ ...OCT, by });
      assert.equal(result.additive, true, by);
      assert.equal(
        result.rows.reduce((s, r) => s + r.amount, 0),
        recovered,
        by
      );
    }
    const campaign = await createRecoveryBreakdown(
      client as never,
      "ws"
    )({ ...OCT, by: "CAMPAIGN" });
    assert.deepEqual(campaign.rows, [
      { key: "c2", name: "Recordatorio SMS", amount: 3000, count: 1 },
      { key: "c1", name: "Mora 8-30 · Voz IA", amount: 1000, count: 1 }
    ]);
    const channel = await createRecoveryBreakdown(client as never, "ws")({ ...OCT, by: "CHANNEL" });
    assert.deepEqual(channel.rows, [
      { key: "SMS", name: null, amount: 3000, count: 1 },
      { key: "VOICE_AI", name: null, amount: 1000, count: 1 }
    ]);
    const outcome = await createRecoveryBreakdown(client as never, "ws")({ ...OCT, by: "OUTCOME" });
    assert.deepEqual(
      outcome.rows.map((r) => r.key),
      ["ENGAGED", "PAYMENT_PROMISE"]
    );
  });

  it("takes the keys of the gestión that recorded a kept promise when no contact counts", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    w.payment(acc, { date: "2026-10-20", amount: 2500 });
    const log = w.gestion(acc, {
      contactedAt: at("2026-10-01"),
      ...mora,
      outcome: "PAYMENT_PROMISE"
    });
    w.promise(log, { dueDate: "2026-10-19" });
    const client = w.client();
    const campaign = await createRecoveryBreakdown(
      client as never,
      "ws"
    )({ ...OCT, by: "CAMPAIGN" });
    assert.deepEqual(campaign.rows, [
      { key: "c1", name: "Mora 8-30 · Voz IA", amount: 2500, count: 1 }
    ]);
    const days = await createRecoveryBreakdown(
      client as never,
      "ws"
    )({ ...OCT, by: "DAYS_SINCE_TOUCH" });
    assert.deepEqual(
      days.rows.map((r) => r.key),
      ["8+"]
    );
  });

  it("shows the campaign of a gestión from another portfolio of the client", async () => {
    const w = world();
    w.portfolio("p1", "client-1");
    w.portfolio("p2", "client-1");
    const acc = w.account("p2", "LN-1");
    w.payment(acc, { date: "2026-10-10", amount: 900 });
    w.gestion(w.account("p1", "LN-1"), { contactedAt: at("2026-10-06"), ...mora });
    const result = await createRecoveryBreakdown(
      w.client() as never,
      "ws"
    )({ ...OCT, by: "CAMPAIGN", portfolioId: "p2" });
    assert.deepEqual(result.rows, [
      { key: "c1", name: "Mora 8-30 · Voz IA", amount: 900, count: 1 }
    ]);
  });

  it("puts an ad-hoc gestión under NONE", async () => {
    const w = world();
    const acc = w.account("p1", "LN-1");
    w.payment(acc, { date: "2026-10-10", amount: 900 });
    w.gestion(acc, { contactedAt: at("2026-10-06") });
    const result = await createRecoveryBreakdown(
      w.client() as never,
      "ws"
    )({ ...OCT, by: "CAMPAIGN" });
    assert.deepEqual(result.rows, [{ key: "NONE", name: null, amount: 900, count: 1 }]);
  });

  it("buckets days since the last touch at 1/2, 3/4 and 7/8", async () => {
    const w = world();
    for (const [i, days] of [0, 1, 2, 3, 4, 7].entries()) {
      const acc = w.account("p1", `LN-${i}`);
      w.payment(acc, { date: "2026-10-10", amount: 1 });
      w.gestion(acc, { contactedAt: at(`2026-10-${String(10 - days).padStart(2, "0")}`) });
    }
    const result = await createRecoveryBreakdown(
      w.client() as never,
      "ws"
    )({ ...OCT, by: "DAYS_SINCE_TOUCH" });
    const byKey = Object.fromEntries(result.rows.map((r) => [r.key, r.count]));
    assert.deepEqual(byKey, { "0-1": 2, "2-3": 2, "4-7": 2 });
  });
});
