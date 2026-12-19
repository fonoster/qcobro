import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { opsAlerts, type OpsConditions } from "./opsAlerts.js";

const now = new Date("2026-12-19T12:00:00Z");
const minutesAgo = (n: number) => new Date(now.getTime() - n * 60_000);

const fine: OpsConditions = {
  now,
  engine: { enabled: true, tickSeconds: 60, lastTickAt: minutesAgo(1) },
  callsStatus: "ok",
  autoPaused: [],
  providerErrors: [],
  settledLastHour: [],
  noResults: { count: 0, oldest: null },
  lateSyncs: [],
  paymentFailed: []
};
const kinds = (c: Partial<OpsConditions>) => opsAlerts({ ...fine, ...c }).map((a) => a.kind);

describe("opsAlerts", () => {
  it("has none when everything is fine", () => assert.deepEqual(kinds({}), []));

  it("opens engine_stopped after 5 minutes without a tick, only while the engine is on", () => {
    const engine = { enabled: true, tickSeconds: 60, lastTickAt: minutesAgo(4) };
    assert.deepEqual(kinds({ engine }), []);
    assert.deepEqual(kinds({ engine: { ...engine, lastTickAt: minutesAgo(6) } }), [
      "engine_stopped"
    ]);
    assert.deepEqual(kinds({ engine: { ...engine, lastTickAt: null } }), ["engine_stopped"]);
    assert.deepEqual(kinds({ engine: { ...engine, enabled: false, lastTickAt: null } }), []);
    // Ticks every 5 minutes: three missed ones, not one.
    assert.deepEqual(
      kinds({ engine: { enabled: true, tickSeconds: 300, lastTickAt: minutesAgo(10) } }),
      []
    );
  });

  it("opens calls_paused only when Fonoster says so", () => {
    assert.deepEqual(kinds({ callsStatus: "paused" }), ["calls_paused"]);
    assert.deepEqual(kinds({ callsStatus: "unknown" }), []);
  });

  it("needs 5 provider errors, and over 80% of at least 20 attempts failed", () => {
    assert.deepEqual(kinds({ providerErrors: [{ channel: "SMS", count: 4 }] }), []);
    assert.deepEqual(kinds({ providerErrors: [{ channel: "SMS", count: 5 }] }), [
      "provider_errors"
    ]);
    const settled = (failed: number, total: number) =>
      kinds({ settledLastHour: [{ channel: "VOICE_AI", failed, total }] });
    assert.deepEqual(settled(19, 19), []);
    assert.deepEqual(settled(16, 20), []);
    assert.deepEqual(settled(17, 20), ["channel_failing"]);
  });

  it("names the record an alert is about, and when it started", () => {
    const [paused, results, late, failed] = opsAlerts({
      ...fine,
      autoPaused: [{ id: "c1", name: "Mora 8-30", updatedAt: minutesAgo(10) }],
      noResults: { count: 3, oldest: minutesAgo(90) },
      lateSyncs: [{ id: "p1", name: "Consumo", lastSyncedAt: null }],
      paymentFailed: [{ workspaceRef: "WO1", since: minutesAgo(5) }]
    });
    assert.deepEqual(paused, {
      kind: "auto_paused",
      key: "c1",
      name: "Mora 8-30",
      count: 0,
      total: 0,
      since: "2026-12-19T11:50:00.000Z"
    });
    assert.equal(results!.count, 3);
    assert.equal(late!.since, null);
    assert.equal(failed!.key, "WO1");
  });
});
