import { test, beforeEach, afterEach, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Config } from "@oclif/core";
import { ValidationError } from "@qcobro/sdk";
import { z } from "zod";
import Sync from "./sync.js";

// Drives the real command class with a loaded oclif Config, swapping only the SDK client
// (no network) and capturing what the command logs.

interface CommandSeams {
  createSdkClient: () => Promise<unknown>;
  log: (message?: string) => void;
}

const seams = Sync.prototype as unknown as CommandSeams;
const original = { createSdkClient: seams.createSdkClient, log: seams.log };

let config: Config;
let calls: unknown[];
let lines: string[];
let syncResult: Record<string, unknown>;
let portfolioSync: (input: unknown) => Promise<unknown>;
let dir: string;

const quietResult = {
  created: 3,
  updated: 412,
  archived: 21,
  total: 415,
  exitsByReason: {
    CAUGHT_UP: 0,
    PAID_OFF: 0,
    WRITTEN_OFF: 0,
    OTHER: 0,
    UNKNOWN: 0,
    classified: 0,
    skipped: 0
  },
  recoveries: { partial: 0, caughtUp: 0, paidOff: 0, amount: 0 }
};

before(async () => {
  config = await Config.load({ root: fileURLToPath(new URL("../../..", import.meta.url)) });
});

beforeEach(() => {
  calls = [];
  lines = [];
  syncResult = quietResult;
  portfolioSync = async () => savedResult;
  dir = mkdtempSync(join(tmpdir(), "qcobro-sync-"));
  seams.createSdkClient = async () => ({
    portfolios: {
      syncAccounts: async (input: unknown) => {
        calls.push(input);
        return syncResult;
      },
      sync: async (input: unknown) => {
        calls.push(input);
        return portfolioSync(input);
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
  // oclif's Command.catch sets the process exit code for a failed command.
  process.exitCode = undefined;
});

function writeJson(name: string, value: unknown): string {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
}

const exits = [
  { externalId: "C-0877", reason: "CAUGHT_UP", missedInstallments: 2, termsAmount: 1500 },
  { externalId: "C-0878", reason: "WRITTEN_OFF" }
];

test("an exits-only sync without --file sends rows: [] and prints the non-zero lines", async () => {
  // Arrange
  const exitsFile = writeJson("exits.json", exits);
  syncResult = {
    created: 0,
    updated: 0,
    archived: 2,
    total: 413,
    exitsByReason: { ...quietResult.exitsByReason, CAUGHT_UP: 1, WRITTEN_OFF: 1 },
    recoveries: { partial: 0, caughtUp: 1, paidOff: 0, amount: 3000 }
  };

  // Act
  await Sync.run(
    ["--portfolio-id", "p1", "--exits", exitsFile, "--mode", "UPDATE_EXISTING"],
    config
  );

  // Assert
  assert.deepEqual(calls, [{ portfolioId: "p1", mode: "UPDATE_EXISTING", rows: [], exits }]);
  assert.deepEqual(lines, [
    "Synced: 0 created, 0 updated, 2 archived (total 413).",
    "Recovered: 0 partial, 1 caught up, 0 paid off (amount 3000).",
    "Exits: 1 caught up, 0 paid off, 1 written off, 0 other, 0 unknown."
  ]);
});

test("the Exits line adds classified and skipped when either is non-zero", async () => {
  // Arrange
  const exitsFile = writeJson("exits.json", exits);
  syncResult = {
    ...quietResult,
    exitsByReason: { ...quietResult.exitsByReason, classified: 2 }
  };

  // Act
  await Sync.run(["--portfolio-id", "p1", "--exits", exitsFile], config);

  // Assert
  assert.equal(
    lines[1],
    "Exits: 0 caught up, 0 paid off, 0 written off, 0 other, 0 unknown, 2 classified, 0 skipped."
  );
  assert.equal(lines.length, 2);
});

test("a --file-only sync that detects nothing prints only the Synced line", async () => {
  // Arrange
  const rowsFile = writeJson("rows.json", [
    { externalId: "C-1042", fullName: "Ana Pérez", outstandingBalance: 7500 }
  ]);

  // Act
  await Sync.run(["--portfolio-id", "p1", "--file", rowsFile, "--mode", "REPLACE"], config);

  // Assert
  assert.deepEqual(lines, ["Synced: 3 created, 412 updated, 21 archived (total 415)."]);
  assert.equal(calls.length, 1);
});

test("REPLACE without --file fails before calling the API", async () => {
  // Arrange
  const exitsFile = writeJson("exits.json", exits);

  // Act + Assert
  await assert.rejects(
    () => Sync.run(["--portfolio-id", "p1", "--exits", exitsFile, "--mode", "REPLACE"], config),
    (err: Error & { oclif?: { exit?: number } }) => {
      assert.equal(
        err.message,
        "--file is required in REPLACE mode (an empty batch would archive every account)"
      );
      assert.equal(err.oclif?.exit, 1);
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

test("neither --file nor --exits fails before calling the API", async () => {
  await assert.rejects(
    () => Sync.run(["--portfolio-id", "p1"], config),
    (err: Error & { oclif?: { exit?: number } }) => {
      assert.equal(err.message, "pass --file, --exits or both");
      assert.equal(err.oclif?.exit, 1);
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

test("an unreadable exits file fails with the read error before calling the API", async () => {
  // Arrange
  const exitsFile = join(dir, "exits.json");
  writeFileSync(exitsFile, "{ not json");

  // Act + Assert
  await assert.rejects(
    () =>
      Sync.run(["--portfolio-id", "p1", "--exits", exitsFile, "--mode", "UPDATE_EXISTING"], config),
    (err: Error & { oclif?: { exit?: number } }) => {
      assert.ok(err.message.startsWith(`Could not read/parse ${exitsFile}: `), err.message);
      assert.equal(err.oclif?.exit, 1);
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

// --- portfolios.sync, with --missing-accounts ---------------------------------------------

const savedResult = {
  dryRun: false,
  accounts: {
    created: 2,
    updated: 294,
    returned: 1,
    corrected: 0,
    unchanged: 0,
    notFound: 0,
    left: { CAUGHT_UP: 2, PAID_OFF: 1, WRITTEN_OFF: 0, OTHER: 0, UNKNOWN: 3 },
    notListed: 3,
    inPortfolio: 297,
    cleared: { phone: 1 }
  },
  recentPayments: {
    created: 0,
    updated: 0,
    voided: 0,
    unchanged: 0,
    ignored: { UNKNOWN_ACCOUNT: 0, OUTSIDE_STAY: 0, TOO_OLD: 0, VOIDED: 0 }
  },
  rejected: [] as unknown[],
  warnings: [] as unknown[]
};

const entries = [
  {
    externalId: "PR-000123",
    status: "IN_PORTFOLIO",
    fullName: "María Pérez",
    outstandingBalance: 8500,
    outstandingPrincipal: 21000
  },
  { externalId: "PR-000124", status: "CAUGHT_UP" }
];

type Exiting = Error & { oclif?: { exit?: number } };

test("--missing-accounts sends portfolios.sync and exits 0 when everything was saved", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);

  // Act
  await Sync.run(["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file], config);

  // Assert
  assert.deepEqual(calls, [{ portfolioId: "p1", missingAccounts: "REMOVE", accounts: entries }]);
  assert.deepEqual(lines, [
    "Accounts: 2 created, 294 updated, 1 returned. Left: 2 caught up, 1 paid off, 0 written off, 0 other, 3 unknown. Active: 297.",
    "Emptied: phone 1."
  ]);
});

test("--missing-accounts exits 3 with rejected entries and prints them without names", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);
  portfolioSync = async () => ({
    ...savedResult,
    accounts: { ...savedResult.accounts, corrected: 1, unchanged: 4, notFound: 2, cleared: {} },
    rejected: [
      {
        list: "accounts",
        index: 42,
        externalId: "PR-000207",
        errors: [
          { field: "outstandingBalance", code: "INVALID_VALUE", message: "must be 0 or more" }
        ]
      }
    ],
    warnings: [
      {
        code: "VALUE_DROPPED",
        message: "a value was not usable and was stored empty",
        count: 1,
        entries: [{ list: "accounts", index: 17, externalId: "PR-000131", field: "phone" }]
      }
    ]
  });

  // Act + Assert
  await assert.rejects(
    () => Sync.run(["--portfolio-id", "p1", "--missing-accounts", "KEEP", "--file", file], config),
    (err: Exiting) => {
      assert.equal(err.oclif?.exit, 3);
      return true;
    }
  );
  assert.deepEqual(lines, [
    "Accounts: 2 created, 294 updated, 1 returned, 1 corrected, 4 unchanged, 2 not found. Left: 2 caught up, 1 paid off, 0 written off, 0 other, 3 unknown. Active: 297.",
    "Warning VALUE_DROPPED (1): accounts[17] PR-000131 phone.",
    "Rejected (1): accounts[42] PR-000207 outstandingBalance INVALID_VALUE."
  ]);
});

test("--missing-accounts exits 3 on a LARGE_REMOVAL warning and 0 on other warnings", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);
  const warned = (code: string) => async () => ({
    ...savedResult,
    warnings: [{ code, message: "m", count: 12, entries: [] }]
  });

  // Act + Assert
  portfolioSync = warned("LARGE_REMOVAL");
  await assert.rejects(
    () =>
      Sync.run(["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file], config),
    (err: Exiting) => err.oclif?.exit === 3
  );
  portfolioSync = warned("NO_CONTACT_DATA");
  await Sync.run(["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file], config);
  assert.ok(lines.includes("Warning NO_CONTACT_DATA (12)."), lines.join("\n"));
});

test("--missing-accounts exits 1 with the server's message when the call fails", async () => {
  // Arrange
  const file = writeJson("accounts.json", []);
  portfolioSync = async () => {
    throw new ValidationError(
      new z.ZodError([
        {
          code: "custom",
          path: ["accounts"],
          message: "send the accounts to remove with a leaving status",
          params: { code: "EMPTY_REMOVE" },
          input: undefined
        }
      ])
    );
  };

  // Act + Assert
  await assert.rejects(
    () =>
      Sync.run(["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file], config),
    (err: Exiting) => {
      assert.equal(err.oclif?.exit, 1);
      assert.equal(
        err.message,
        "accounts EMPTY_REMOVE: send the accounts to remove with a leaving status"
      );
      return true;
    }
  );
});

test("--dry-run sends dryRun and exits with the code the same call would give", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);
  portfolioSync = async () => ({
    ...savedResult,
    dryRun: true,
    warnings: [{ code: "VALUE_DROPPED", message: "m", count: 1, entries: [] }]
  });

  // Act + Assert
  await assert.rejects(
    () =>
      Sync.run(
        ["--portfolio-id", "p1", "--missing-accounts", "KEEP", "--file", file, "--dry-run"],
        config
      ),
    (err: Exiting) => err.oclif?.exit === 3
  );
  assert.deepEqual(calls, [
    { portfolioId: "p1", missingAccounts: "KEEP", accounts: entries, dryRun: true }
  ]);
  assert.equal(lines[0], "Dry run: nothing was saved.");
});

test("--json prints the raw result", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);

  // Act
  await Sync.run(
    ["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file, "--json"],
    config
  );

  // Assert
  assert.deepEqual(JSON.parse(lines.join("\n")), savedResult);
});

test("--payments sends recentPayments and prints the Payments line", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);
  const payments = [
    { externalId: "PR-000124", paymentId: "RC-88120", date: "2026-12-16", amount: 2500 },
    { externalId: "PR-000117", paymentId: "RC-88031", voided: true }
  ];
  const paymentsFile = writeJson("payments.json", payments);
  portfolioSync = async () => ({
    ...savedResult,
    recentPayments: {
      created: 14,
      updated: 1,
      voided: 1,
      unchanged: 96,
      ignored: { UNKNOWN_ACCOUNT: 2, OUTSIDE_STAY: 310, TOO_OLD: 0, VOIDED: 0 }
    }
  });

  // Act
  await Sync.run(
    [
      "--portfolio-id",
      "p1",
      "--missing-accounts",
      "REMOVE",
      "--file",
      file,
      "--payments",
      paymentsFile
    ],
    config
  );

  // Assert
  assert.deepEqual(calls, [
    { portfolioId: "p1", missingAccounts: "REMOVE", accounts: entries, recentPayments: payments }
  ]);
  assert.deepEqual(lines.slice(1), [
    "Emptied: phone 1.",
    "Payments: 14 created, 1 updated, 1 voided, 96 unchanged. Ignored: 2 unknown account, 310 outside its stay, 0 too old, 0 voided."
  ]);
});

test("--payments exits 3 with a rejected payment and names its paymentId", async () => {
  // Arrange
  const file = writeJson("accounts.json", entries);
  const paymentsFile = writeJson("payments.json", [
    { externalId: "PR-000124", paymentId: "RC-1", date: "2099-01-01", amount: 1 }
  ]);
  portfolioSync = async () => ({
    ...savedResult,
    rejected: [
      {
        list: "recentPayments",
        index: 0,
        externalId: "PR-000124",
        paymentId: "RC-1",
        errors: [{ field: "date", code: "FUTURE_DATE", message: "after today" }]
      }
    ]
  });

  // Act + Assert
  await assert.rejects(
    () =>
      Sync.run(
        [
          "--portfolio-id",
          "p1",
          "--missing-accounts",
          "KEEP",
          "--file",
          file,
          "--payments",
          paymentsFile
        ],
        config
      ),
    (err: Exiting) => err.oclif?.exit === 3
  );
  assert.ok(
    lines.includes("Rejected (1): recentPayments[0] PR-000124 RC-1 date FUTURE_DATE."),
    lines.join("\n")
  );
});

test("--payments without --missing-accounts is refused before calling the API", async () => {
  const paymentsFile = writeJson("payments.json", []);
  await assert.rejects(
    () =>
      Sync.run(
        ["--portfolio-id", "p1", "--file", paymentsFile, "--payments", paymentsFile],
        config
      ),
    (err: Exiting) => {
      assert.equal(err.message, "--payments needs --missing-accounts");
      assert.equal(err.oclif?.exit, 1);
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

for (const extra of [
  ["--mode", "REPLACE"],
  ["--exits", "exits.json"]
]) {
  test(`--missing-accounts with ${extra[0]} is refused before calling the API`, async () => {
    // Arrange
    const file = writeJson("accounts.json", entries);

    // Act + Assert
    await assert.rejects(
      () =>
        Sync.run(
          ["--portfolio-id", "p1", "--missing-accounts", "REMOVE", "--file", file, ...extra],
          config
        ),
      (err: Exiting) => {
        assert.equal(err.message, "--missing-accounts can't be used with --mode or --exits");
        assert.equal(err.oclif?.exit, 1);
        return true;
      }
    );
    assert.equal(calls.length, 0);
  });
}

test("--missing-accounts without --file fails before calling the API", async () => {
  await assert.rejects(
    () => Sync.run(["--portfolio-id", "p1", "--missing-accounts", "KEEP"], config),
    (err: Exiting) => {
      assert.equal(err.message, "--missing-accounts needs --file");
      assert.equal(err.oclif?.exit, 1);
      return true;
    }
  );
  assert.equal(calls.length, 0);
});
