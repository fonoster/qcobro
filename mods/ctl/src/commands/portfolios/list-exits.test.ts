import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import ListExits from "./list-exits.js";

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
            id: "ex-1",
            externalId: "LN001023",
            fullName: "Ana Pérez",
            reason: "UNKNOWN",
            exitedAt: new Date("2026-11-12T12:00:00Z"),
            missedInstallments: 3,
            termsAmount: 2500,
            classifiedAt: null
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

test("prints the exits without an AMOUNT IF RECOVERED column", async () => {
  // Act
  await ListExits.run(["--portfolio-id", "p1"], config);

  // Assert
  assert.match(output, /^EXITED\s+EXTERNAL ID\s+NAME\s+REASON\s+INSTALLMENTS\s*$/m);
  assert.match(output, /^2026-11-12\s+LN001023\s+Ana Pérez\s+UNKNOWN\s+3\s*$/m);
  assert.doesNotMatch(output, /AMOUNT IF RECOVERED/);
});
