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
let calls: unknown[];

const item = (fields: Record<string, unknown>) => ({
  id: "pay-1",
  portfolioId: "p1",
  portfolioAccountId: "acc-1",
  externalId: "LN001023",
  fullName: "Ana Pérez",
  paymentId: "RC-88121",
  date: "2026-10-14",
  amount: 1500,
  source: "CLIENT",
  counted: true,
  context: {
    hasGestion: true,
    touches: 1,
    activeCampaigns: [],
    lastTouch: {
      contactLogId: "l1",
      agentType: "VOICE_AI",
      delivery: "DELIVERED",
      path: "ENGAGED",
      outcome: null,
      contactedAt: "2026-10-12T15:00:00.000Z"
    },
    daysSinceLastTouch: 2
  },
  ...fields
});

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  output = "";
  calls = [];
  seams.createSdkClient = async () => ({
    recovery: {
      list: async (input: unknown) => {
        calls.push(input);
        return {
          items: [
            item({}),
            item({
              paymentId: "console-7",
              amount: 12600,
              source: "CONSOLE",
              counted: false,
              context: { ...item({}).context, hasGestion: false, lastTouch: null }
            })
          ],
          total: 2
        };
      }
    }
  });
  seams.log = (message?: string) => {
    output += `${message ?? ""}\n`;
  };
});

afterEach(() => {
  seams.createSdkClient = original.createSdkClient;
  seams.log = original.log;
  process.exitCode = undefined;
});

const period = ["--from", "2026-10-01", "--to", "2026-10-31"];

test("prints DATE, PAYMENT ID, EXTERNAL ID, AMOUNT and GESTION", async () => {
  // Act
  await List.run(period, config);

  // Assert
  assert.match(output, /^DATE\s+PAYMENT ID\s+EXTERNAL ID\s+AMOUNT\s+GESTION\s*$/m);
  assert.match(output, /^2026-10-14\s+RC-88121\s+LN001023\s+1500\s+VOICE_AI\s*$/m);
  assert.match(output, /^2026-10-14\s+console-7\s+LN001023\s+\(12600\)\s+-\s*$/m);
  assert.deepEqual(calls, [
    {
      from: "2026-10-01",
      to: "2026-10-31",
      portfolioId: undefined,
      hasGestion: undefined,
      limit: 50,
      offset: 0
    }
  ]);
});

test("rejects --kind", async () => {
  // Act / Assert
  await assert.rejects(List.run([...period, "--kind", "CAUGHT_UP"], config), /kind/);
  assert.equal(calls.length, 0);
});
