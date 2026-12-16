import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import ListExits from "./list-exits.js";

// Drives the real command class with a loaded oclif Config, swapping only the SDK client
// (no network) and capturing what the command logs.

interface CommandSeams {
  createSdkClient: () => Promise<unknown>;
  log: (message?: string) => void;
}

const seams = ListExits.prototype as unknown as CommandSeams;
const original = { createSdkClient: seams.createSdkClient, log: seams.log };

let config: Config;
let output: string;

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  output = "";
  seams.createSdkClient = async () => ({
    portfolios: {
      listExits: async () => ({
        items: [
          {
            exitedAt: "2026-10-14T15:00:00.000Z",
            externalId: "LN001023",
            fullName: "Ana Pérez",
            reason: "UNKNOWN",
            missedInstallments: 3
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

test("prints the exits without an amount", async () => {
  await ListExits.run(["--portfolio-id", "p1"], config);
  assert.match(output, /^EXITED\s+EXTERNAL ID\s+NAME\s+REASON\s+INSTALLMENTS\s*$/m);
  assert.match(output, /^2026-10-14\s+LN001023\s+Ana Pérez\s+UNKNOWN\s+3\s*$/m);
});
