import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ClassifyExits from "./classify-exits.js";

interface CommandSeams {
  createSdkClient: () => Promise<unknown>;
  log: (message?: string) => void;
}

const seams = ClassifyExits.prototype as unknown as CommandSeams;
const original = { createSdkClient: seams.createSdkClient, log: seams.log };

let config: Config;
let lines: string[];
let calls: unknown[];

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  lines = [];
  calls = [];
  seams.createSdkClient = async () => ({
    portfolios: {
      classifyExits: async (input: unknown) => {
        calls.push(input);
        return { classified: 3, promisesMet: 2 };
      }
    }
  });
  seams.log = (message?: string) => {
    lines.push(message ?? "");
  };
});

afterEach(() => {
  seams.createSdkClient = original.createSdkClient;
  seams.log = original.log;
  process.exitCode = undefined;
});

test("sends the exits and prints the classified and met counts", async () => {
  // Arrange
  const exits = [
    { externalId: "LN001023", reason: "PAID_OFF" },
    { externalId: "LN001024", reason: "CAUGHT_UP" },
    { externalId: "LN001025", reason: "WRITTEN_OFF" }
  ];
  const file = join(mkdtempSync(join(tmpdir(), "qcobro-classify-")), "exits.json");
  writeFileSync(file, JSON.stringify(exits));

  // Act
  await ClassifyExits.run(["--portfolio-id", "p1", "--file", file], config);

  // Assert
  assert.deepEqual(calls, [{ portfolioId: "p1", exits }]);
  assert.deepEqual(lines, ["Classified 3; 2 promises met."]);
});
