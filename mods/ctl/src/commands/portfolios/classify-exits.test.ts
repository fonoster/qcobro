import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import ClassifyExits from "./classify-exits.js";

// Drives the real command class with a loaded oclif Config, swapping only the SDK client
// (no network) and capturing what the command logs.

interface CommandSeams {
  createSdkClient: () => Promise<unknown>;
  log: (message?: string) => void;
}

const seams = ClassifyExits.prototype as unknown as CommandSeams;
const original = { createSdkClient: seams.createSdkClient, log: seams.log };

let config: Config;
let output: string;

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  output = "";
  seams.createSdkClient = async () => ({
    portfolios: { classifyExits: async () => ({ classified: 3, promisesMet: 2 }) }
  });
  seams.log = (message?: string) => {
    output += `${message ?? ""}\n`;
  };
});

afterEach(() => {
  seams.createSdkClient = original.createSdkClient;
  seams.log = original.log;
});

test("prints how many exits were classified and promises met", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "qcobro-classify-")), "classify.json");
  writeFileSync(file, JSON.stringify([{ externalId: "C-0877", reason: "CAUGHT_UP" }]));
  await ClassifyExits.run(["--portfolio-id", "p1", "--file", file], config);
  assert.equal(output, "Classified 3; 2 promises met.\n");
});
