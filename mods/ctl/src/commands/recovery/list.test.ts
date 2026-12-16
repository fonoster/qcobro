import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import List from "./list.js";

// Drives the real command class with a loaded oclif Config, swapping only the SDK client
// (no network) and capturing what the command logs.

interface CommandSeams {
  createSdkClient: () => Promise<unknown>;
  log: (message?: string) => void;
}

const seams = List.prototype as unknown as CommandSeams;
const original = { createSdkClient: seams.createSdkClient, log: seams.log };

let config: Config;
let output: string;

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  output = "";
  seams.createSdkClient = async () => ({
    recovery: {
      list: async () => ({
        items: [
          {
            date: "2026-10-14",
            paymentId: "PG-88121",
            externalId: "LN001023",
            amount: 1500,
            context: { lastTouch: { agentType: "VOICE_AI" } }
          }
        ],
        total: 1
      })
    }
  });
  seams.log = (message?: string) => {
    output += `${message ?? ""}\n`;
  };
});

afterEach(() => {
  seams.createSdkClient = original.createSdkClient;
  seams.log = original.log;
});

const period = ["--from", "2026-10-01", "--to", "2026-10-31"];

test("prints each payment with its date and id", async () => {
  await List.run(period, config);
  assert.match(output, /^DATE\s+PAYMENT ID\s+EXTERNAL ID\s+AMOUNT\s+GESTION\s*$/m);
  assert.match(output, /^2026-10-14\s+PG-88121\s+LN001023\s+1500\s+VOICE_AI\s*$/m);
});

test("--kind no longer exists", async () => {
  await assert.rejects(() => List.run([...period, "--kind", "PARTIAL"], config), /--kind/);
  process.exitCode = undefined;
});
