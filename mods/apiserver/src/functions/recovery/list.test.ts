import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRecoveryList } from "./list.js";
import { createRecoverySummary } from "./summary.js";
import { payment, readClient } from "./fakeDb.js";

const OCT = { from: "2026-10-01", to: "2026-10-31" };

describe("recovery.list", () => {
  it("lists the period's payments newest first with the account's id and name", async () => {
    const older = payment({ date: new Date("2026-10-01T00:00:00Z") });
    const newer = payment({ date: new Date("2026-10-31T00:00:00Z"), paymentId: "PG-88121" });
    const client = readClient({
      payments: [older, newer, payment({ date: new Date("2026-11-01T00:00:00Z") })]
    });
    const result = await createRecoveryList(client as never, "ws")(OCT);
    assert.equal(result.total, 2);
    assert.deepEqual(
      result.items.map((i) => i.id),
      [newer.id, older.id]
    );
    assert.deepEqual(result.items[0], {
      id: newer.id,
      portfolioId: "p1",
      portfolioAccountId: newer.portfolioAccountId,
      externalId: `C-${newer.id}`,
      fullName: "Ana Pérez",
      paymentId: "PG-88121",
      date: "2026-10-31",
      amount: 1000,
      context: newer.context
    });
  });

  it("filters by gestión, ignores a leftover kind, and pages", async () => {
    const client = readClient({
      payments: [payment(), payment({ hasGestion: false }), payment()]
    });
    const list = createRecoveryList(client as never, "ws");
    const withGestion = await list({ ...OCT, hasGestion: true, kind: "PARTIAL" } as never);
    assert.equal(withGestion.total, 2);
    const page = await list({ ...OCT, limit: 1, offset: 1 });
    assert.equal(page.items.length, 1);
    assert.equal(page.total, 3);
  });

  it("adds up, unfiltered, to recovered + withoutGestion of the summary", async () => {
    const client = readClient({
      payments: [payment({ amount: 1500 }), payment({ amount: 800, hasGestion: false })]
    });
    const { items } = await createRecoveryList(client as never, "ws")(OCT);
    const summary = await createRecoverySummary(client as never, "ws")(OCT);
    assert.equal(
      items.reduce((sum, i) => sum + i.amount, 0),
      summary.recovered + summary.withoutGestion
    );
    assert.equal(summary.recovered, 1500);
  });
});
