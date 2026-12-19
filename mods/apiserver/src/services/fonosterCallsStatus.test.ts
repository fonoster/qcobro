import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { FonosterConfig } from "@qcobro/common";
import { createFonosterCallsStatus } from "./fonosterCallsStatus.js";

const settings = { accessKeyId: "WO1", apiKey: "k", apiSecret: "s" } as FonosterConfig;
const status = (read: () => Promise<boolean>) => createFonosterCallsStatus(settings, read, 20)();

describe("createFonosterCallsStatus", () => {
  it("is off without Fonoster, or when it has no billing", async () => {
    assert.equal(await createFonosterCallsStatus(undefined)(), "off");
    assert.equal(
      await status(() => Promise.reject(Object.assign(new Error("no"), { code: 12 }))),
      "off"
    );
  });

  it("reads paused and not paused", async () => {
    assert.equal(await status(async () => true), "paused");
    assert.equal(await status(async () => false), "ok");
  });

  it("is unknown, never ok, when Fonoster fails or doesn't answer", async () => {
    assert.equal(await status(() => Promise.reject(new Error("down"))), "unknown");
    assert.equal(await status(() => new Promise(() => undefined)), "unknown");
  });
});
