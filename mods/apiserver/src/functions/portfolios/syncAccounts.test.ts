import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { createSyncAccounts } from "./syncAccounts.js";
import { ValidationError } from "@qcobro/common";
import type { SyncAccountsClient, SyncResult } from "@qcobro/common";

type Row = Record<string, unknown>;

const DAY = 24 * 60 * 60 * 1000;

const BASE_ROW = {
  externalId: "C001",
  fullName: "Ana García",
  outstandingBalance: 1000,
  principalAmount: 1200,
  termsAmount: 100,
  termsLength: 12,
  daysPastDue: 30,
  missedInstallments: 1
};

const isNumber = (value: unknown): value is number => typeof value === "number";

/** Matches a stored row against the subset of Prisma `where` syntax the sync uses. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (cond instanceof Date) return value instanceof Date && value.getTime() === cond.getTime();
    if (typeof cond === "object") {
      const c = cond as Row;
      if ("in" in c) return (c.in as unknown[]).includes(value);
      if ("gt" in c || "lte" in c) {
        const t = (value as Date).getTime();
        if (c.gt && !(t > (c.gt as Date).getTime())) return false;
        if (c.lte && !(t <= (c.lte as Date).getTime())) return false;
        return true;
      }
      return matches(value as Row, c);
    }
    return value === cond;
  });
}

interface Seed {
  accounts?: Row[];
  exits?: Row[];
  promises?: Row[];
}

let seq = 0;

function account(externalId: string, fields: Row = {}): Row {
  return {
    id: `acc-${externalId}`,
    portfolioId: "p1",
    externalId,
    fullName: "Test",
    outstandingBalance: 1000,
    termsAmount: 100,
    missedInstallments: 3,
    archivedAt: null,
    contactCorrections: {},
    lastSyncedAt: new Date(Date.now() - 7 * DAY),
    createdAt: new Date(Date.now() - 30 * DAY),
    ...fields
  };
}

function promise(accountExternalId: string, fields: Row = {}): Row {
  return {
    id: `pr-${++seq}`,
    portfolioAccountId: `acc-${accountExternalId}`,
    status: "PENDING",
    expiredByExitId: null,
    ...fields
  };
}

/** An in-memory stand-in for the Prisma transaction, honouring every `where` it receives. */
function makeDb(seed: Seed = {}) {
  const db = {
    accounts: (seed.accounts ?? []).map((a) => ({ ...a })),
    exits: (seed.exits ?? []).map((e) => ({ ...e })),
    recoveries: [] as Row[],
    promises: (seed.promises ?? []).map((p) => ({ ...p })),
    locks: [] as unknown[],
    created: [] as Row[],
    portfolioUpdate: null as Row | null,
    dailyPrincipals: new Map<string, number | null>(),
    timeout: undefined as number | undefined
  };

  const tx = {
    $queryRaw: async (_q: TemplateStringsArray, ...values: unknown[]) => {
      db.locks.push(values[0]);
      return [];
    },
    portfolio: {
      update: async (args: { data: Row }) => {
        db.portfolioUpdate = args.data;
        return { id: "p1" };
      }
    },
    portfolioAccount: {
      findMany: async (args: { where: Row }) =>
        db.accounts.filter((a) => matches(a, args.where)).map((a) => ({ ...a })),
      count: async (args: { where: Row }) =>
        db.accounts.filter((a) => matches(a, args.where)).length,
      aggregate: async (args: { where: Row }) => {
        // Like Prisma: _sum and _count skip nulls, and _sum is null when every value is.
        const active = db.accounts.filter((a) => matches(a, args.where));
        const principals = active.map((a) => a.outstandingPrincipal ?? null).filter(isNumber);
        return {
          _sum: {
            outstandingBalance: active.reduce((s, a) => s + (a.outstandingBalance as number), 0),
            outstandingPrincipal: principals.length ? principals.reduce((s, v) => s + v, 0) : null
          },
          _count: { outstandingPrincipal: principals.length }
        };
      },
      create: async (args: { data: Row }) => {
        const acc = {
          id: `acc-${args.data.externalId}`,
          createdAt: new Date(),
          contactCorrections: {},
          ...args.data
        };
        db.accounts.push(acc);
        db.created.push(args.data);
        return acc;
      },
      update: async (args: {
        where: { portfolioId_externalId: { externalId: string } };
        data: Row;
      }) => {
        const acc = db.accounts.find(
          (a) => a.externalId === args.where.portfolioId_externalId.externalId
        )!;
        Object.assign(acc, args.data);
        return acc;
      },
      updateMany: async (args: { where: Row; data: Row }) => {
        const hit = db.accounts.filter((a) => matches(a, args.where));
        hit.forEach((a) => Object.assign(a, args.data));
        return { count: hit.length };
      }
    },
    portfolioDailyPrincipal: {
      upsert: async (args: {
        create: { day: Date; assignedPrincipal: number | null };
        update: { assignedPrincipal: number | null };
      }) => {
        const day = args.create.day.toISOString();
        const known = db.dailyPrincipals.has(day);
        db.dailyPrincipals.set(day, (known ? args.update : args.create).assignedPrincipal);
      }
    },
    accountExit: {
      findMany: async (args: { where: Row }) =>
        db.exits
          .filter((e) => matches(e, args.where))
          .sort((a, b) => (b.exitedAt as Date).getTime() - (a.exitedAt as Date).getTime()),
      createMany: async (args: { data: Row[] }) => {
        args.data.forEach((e) => db.exits.push({ classifiedAt: null, reenteredAt: null, ...e }));
        return { count: args.data.length };
      },
      updateMany: async (args: { where: Row; data: Row }) => {
        const hit = db.exits.filter((e) => matches(e, args.where));
        hit.forEach((e) => Object.assign(e, args.data));
        return { count: hit.length };
      }
    },
    // Never called: a sync records no money. Kept so a regression shows up in db.recoveries.
    recovery: {
      createMany: async (args: { data: Row[] }) => {
        db.recoveries.push(...args.data);
        return { count: args.data.length };
      }
    },
    paymentPromise: {
      findMany: async (args: { where: Row }) => db.promises.filter((p) => matches(p, args.where)),
      updateMany: async (args: { where: Row; data: Row }) => {
        const hit = db.promises.filter((p) => matches(p, args.where));
        hit.forEach((p) => Object.assign(p, args.data));
        return { count: hit.length };
      }
    }
  };

  const settings = { workspaceRef: "ws", timezone: "America/Santo_Domingo" };
  const client = {
    workspaceSettings: { findUnique: async () => settings, upsert: async () => settings },
    $transaction: async (fn: (t: never) => unknown, options?: { timeout?: number }) => {
      db.timeout = options?.timeout;
      return fn(tx as never);
    }
  } as unknown as SyncAccountsClient;
  return { client, db };
}

function sync(t: ReturnType<typeof makeDb>, input: Row): Promise<SyncResult> {
  return createSyncAccounts(t.client, "ws")({ portfolioId: "p1", ...input });
}

const row = (externalId: string, fields: Row = {}) => ({ ...BASE_ROW, externalId, ...fields });

describe("syncAccounts", () => {
  describe("accounts", () => {
    it("creates new accounts in APPEND_ONLY mode and updates portfolio totals", async () => {
      const t = makeDb();
      const result = await sync(t, { mode: "APPEND_ONLY", rows: [row("C001"), row("C002")] });
      assert.equal(result.created, 2);
      assert.equal(result.total, 2);
      assert.equal(t.db.portfolioUpdate?.accountCount, 2);
      assert.equal(t.db.portfolioUpdate?.totalOutstandingBalance, 2000);
      assert.ok(t.db.portfolioUpdate?.lastSyncedAt instanceof Date);
    });

    it("updates existing accounts in UPDATE_EXISTING mode", async () => {
      const t = makeDb({ accounts: [account("C001")] });
      const result = await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [row("C001", { outstandingBalance: 800 })]
      });
      assert.equal(result.updated, 1);
      assert.equal(t.db.accounts[0]!.outstandingBalance, 800);
    });

    it("does NOT archive in APPEND_ONLY mode even if accounts are missing from the file", async () => {
      const t = makeDb({ accounts: [account("C001"), account("C002")] });
      const result = await sync(t, { mode: "APPEND_ONLY", rows: [row("C003")] });
      assert.equal(result.archived, 0);
      assert.equal(t.db.exits.length, 0);
    });

    it("empties the portfolio when REPLACE is called with an empty batch", async () => {
      const t = makeDb({ accounts: [account("C001"), account("C002")] });
      const result = await sync(t, { mode: "REPLACE", rows: [] });
      assert.equal(result.archived, 2);
      assert.equal(result.total, 0);
      assert.equal(t.db.portfolioUpdate?.accountCount, 0);
    });

    it("REPLACE with an empty batch on an already-empty portfolio archives nothing", async () => {
      const t = makeDb();
      const result = await sync(t, { mode: "REPLACE", rows: [] });
      assert.equal(result.archived, 0);
      assert.equal(result.total, 0);
    });

    it("throws ValidationError when rows and exits are both empty outside REPLACE", async () => {
      for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"] as const) {
        const t = makeDb({ accounts: [account("C001")] });
        await assert.rejects(sync(t, { mode, rows: [] }), ValidationError);
        assert.equal(t.db.portfolioUpdate, null);
      }
    });

    it("locks the portfolio row and gives the transaction an explicit timeout", async () => {
      const t = makeDb();
      await sync(t, { mode: "APPEND_ONLY", rows: [row("C001")] });
      assert.deepEqual(t.db.locks, ["p1"]);
      assert.equal(t.db.timeout, 60_000);
    });

    it("normalizes a non-canonical but parseable phone to E.164 at write time", async () => {
      const t = makeDb();
      await sync(t, { mode: "APPEND_ONLY", rows: [row("C001", { phone: "1 (809) 123-4567" })] });
      assert.equal(t.db.created[0]!.phone, "+18091234567");
    });

    it("throws ValidationError and writes nothing when any row has an unparseable phone", async () => {
      const t = makeDb();
      await assert.rejects(
        sync(t, {
          mode: "APPEND_ONLY",
          rows: [row("C001"), row("C002", { phone: "not-a-phone-number" })]
        }),
        ValidationError
      );
      assert.equal(t.db.accounts.length, 0);
      assert.equal(t.db.portfolioUpdate, null);
    });

    it("creates an account with 0 when a new row omits termsAmount and missedInstallments", async () => {
      const t = makeDb();
      const rest: Row = row("C001");
      delete rest.missedInstallments;
      delete rest.termsAmount;
      await sync(t, { mode: "APPEND_ONLY", rows: [rest] });
      assert.equal(t.db.created[0]!.missedInstallments, 0);
      assert.equal(t.db.created[0]!.termsAmount, 0);
    });

    it("sets lastSyncedAt on every account written from rows", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A"), row("B")] });
      for (const acc of t.db.accounts) {
        assert.ok(Date.now() - (acc.lastSyncedAt as Date).getTime() < 5_000);
      }
    });
  });

  describe("outstanding principal", () => {
    const totals = (t: ReturnType<typeof makeDb>) => Object.fromEntries(t.db.dailyPrincipals);

    /** Runs `fn` with the clock stopped at `iso`. */
    async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
      mock.timers.enable({ apis: ["Date"], now: new Date(iso) });
      try {
        return await fn();
      } finally {
        mock.timers.reset();
      }
    }

    it("stores it and leaves principalAmount alone, on new and existing accounts", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [row("A", { outstandingPrincipal: 800 }), row("B", { outstandingPrincipal: 0 })]
      });
      assert.deepEqual(
        t.db.accounts.map((a) => [a.outstandingPrincipal, a.principalAmount]),
        [
          [800, 1200],
          [0, 1200]
        ]
      );
    });

    it("clears the stored value when a row omits it, but not on an exits-only call", async () => {
      const t = makeDb({
        accounts: [
          account("A", { outstandingPrincipal: 800 }),
          account("B", { outstandingPrincipal: 500 }),
          account("C", { outstandingPrincipal: 100 })
        ]
      });
      await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "C", reason: "OTHER" }]
      });
      assert.equal(t.db.accounts[0]!.outstandingPrincipal, 800);
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A")] });
      assert.equal(t.db.accounts[0]!.outstandingPrincipal, null);
      assert.equal(t.db.accounts[1]!.outstandingPrincipal, 500);
    });

    it("keeps one daily row per local day, with the last sync's total", async () => {
      const t = makeDb();
      const run = (outstandingPrincipal: number) =>
        sync(t, { mode: "REPLACE", rows: [row("A", { outstandingPrincipal })] });
      await at("2026-10-14T12:00:00Z", () => run(900));
      await at("2026-10-14T20:00:00Z", () => run(700));
      await at("2026-10-15T12:00:00Z", () => run(600));
      assert.deepEqual(totals(t), {
        "2026-10-14T00:00:00.000Z": 700,
        "2026-10-15T00:00:00.000Z": 600
      });
    });

    it("files a sync at 23:30 local on Oct 31 under October", async () => {
      const t = makeDb();
      await at("2026-11-01T03:30:00Z", () =>
        sync(t, { mode: "REPLACE", rows: [row("A", { outstandingPrincipal: 900 })] })
      );
      assert.deepEqual(totals(t), { "2026-10-31T00:00:00.000Z": 900 });
    });

    it("drops the accounts that left from the day's total on an exits-only call", async () => {
      const t = makeDb({
        accounts: [
          account("A", { outstandingPrincipal: 800 }),
          account("B", { outstandingPrincipal: 500 })
        ]
      });
      const exit = (externalId: string) =>
        at("2026-10-14T12:00:00Z", () =>
          sync(t, { mode: "UPDATE_EXISTING", rows: [], exits: [{ externalId, reason: "OTHER" }] })
        );
      await exit("B");
      assert.deepEqual(totals(t), { "2026-10-14T00:00:00.000Z": 800 });
      await exit("A");
      assert.deepEqual(totals(t), { "2026-10-14T00:00:00.000Z": 0 });
    });

    it("stores null for the day when any active account lacks it", async () => {
      const t = makeDb();
      await at("2026-10-14T12:00:00Z", () =>
        sync(t, { mode: "REPLACE", rows: [row("A", { outstandingPrincipal: 900 }), row("B")] })
      );
      assert.deepEqual(totals(t), { "2026-10-14T00:00:00.000Z": null });
    });
  });

  describe("no money", () => {
    for (const mode of ["UPDATE_EXISTING", "REPLACE"] as const) {
      it(`records nothing when missedInstallments, the balance or the last payment drop in ${mode}`, async () => {
        const t = makeDb({ accounts: [account("A", { missedInstallments: 3, termsAmount: 100 })] });
        const result = await sync(t, {
          mode,
          rows: [
            row("A", {
              missedInstallments: 1,
              outstandingBalance: 100,
              lastPaymentAmount: 2000,
              lastPaymentDate: "2026-10-01"
            })
          ]
        });
        assert.equal(t.db.recoveries.length, 0);
        assert.equal("recoveries" in result, false);
        assert.equal(t.db.accounts[0]!.missedInstallments, 1);
      });
    }

    it("keeps the stored values when a row omits missedInstallments", async () => {
      const t = makeDb({ accounts: [account("A", { missedInstallments: 3, termsAmount: 100 })] });
      const rest: Row = row("A");
      delete rest.missedInstallments;
      delete rest.termsAmount;
      await sync(t, { mode: "UPDATE_EXISTING", rows: [rest] });
      assert.equal(t.db.accounts[0]!.missedInstallments, 3);
      assert.equal(t.db.accounts[0]!.termsAmount, 100);
    });

    it("starts a new episode when an exited account comes back", async () => {
      const exitedAt = new Date(Date.now() - 10 * DAY);
      const t = makeDb({
        accounts: [account("A", { missedInstallments: 3, archivedAt: exitedAt })],
        exits: [
          {
            id: "ex-1",
            portfolioAccountId: "acc-A",
            reason: "CAUGHT_UP",
            exitedAt,
            reenteredAt: null
          }
        ]
      });
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A", { missedInstallments: 1 })] });
      assert.equal(t.db.accounts[0]!.archivedAt, null);
      assert.ok(t.db.exits[0]!.reenteredAt instanceof Date);
    });
  });

  describe("exits", () => {
    it("records no money for a CAUGHT_UP that still carries the two numbers, and marks PENDING promises MET", async () => {
      const t = makeDb({
        accounts: [account("A", { missedInstallments: 3, termsAmount: 100 }), account("B")],
        promises: [promise("A"), promise("B")]
      });
      const result = await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "A", reason: "CAUGHT_UP", missedInstallments: 4, termsAmount: 150 }]
      });
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(t.db.exits[0]!.missedInstallments, 3, "the account's stored values");
      assert.equal(t.db.exits[0]!.termsAmount, 100);
      assert.equal(t.db.promises[0]!.status, "MET");
      assert.equal(t.db.promises[1]!.status, "PENDING");
      assert.ok(t.db.accounts[0]!.archivedAt instanceof Date);
      assert.equal(result.archived, 1);
      assert.equal(result.exitsByReason.CAUGHT_UP, 1);
      assert.equal("recoveries" in result, false);
    });

    it("accepts PAID_OFF with only externalId and reason, recording no money", async () => {
      const t = makeDb({ accounts: [account("A")], promises: [promise("A")] });
      await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "A", reason: "PAID_OFF" }]
      });
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(t.db.exits[0]!.reason, "PAID_OFF");
      assert.equal(t.db.promises[0]!.status, "MET");
    });

    it("stores an empty context on the exit", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await sync(t, { mode: "REPLACE", rows: [] });
      assert.deepEqual(t.db.exits[0]!.context, {
        hasGestion: false,
        touches: 0,
        activeCampaigns: [],
        lastTouch: null,
        daysSinceLastTouch: null
      });
    });

    for (const reason of ["WRITTEN_OFF", "OTHER"] as const) {
      it(`archives a ${reason} exit, records no money and expires promises with the exit id`, async () => {
        const t = makeDb({ accounts: [account("A")], promises: [promise("A")] });
        const result = await sync(t, {
          mode: "UPDATE_EXISTING",
          rows: [],
          exits: [{ externalId: "A", reason }]
        });
        assert.equal(t.db.recoveries.length, 0);
        assert.equal(t.db.exits[0]!.reason, reason);
        assert.equal(t.db.exits[0]!.missedInstallments, 3);
        assert.equal(t.db.promises[0]!.status, "EXPIRED");
        assert.equal(t.db.promises[0]!.expiredByExitId, t.db.exits[0]!.id);
        assert.equal(result.exitsByReason[reason], 1);
      });
    }

    it("leaves UNKNOWN exits for accounts missing from a REPLACE and expires their promises", async () => {
      const t = makeDb({ accounts: [account("A"), account("B")], promises: [promise("B")] });
      const result = await sync(t, {
        mode: "REPLACE",
        rows: [row("A", { missedInstallments: 3 })]
      });
      assert.equal(t.db.exits.length, 1);
      assert.equal(t.db.exits[0]!.reason, "UNKNOWN");
      assert.equal(t.db.exits[0]!.portfolioAccountId, "acc-B");
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(t.db.promises[0]!.status, "EXPIRED");
      assert.equal(t.db.promises[0]!.expiredByExitId, t.db.exits[0]!.id);
      assert.equal(result.exitsByReason.UNKNOWN, 1);
      assert.equal(result.archived, 1);
    });

    for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"] as const) {
      it(`creates no UNKNOWN exit in ${mode}, but applies listed exits`, async () => {
        const t = makeDb({
          accounts: [account("A"), account("B"), account("C")],
          promises: [promise("B")]
        });
        await sync(t, {
          mode,
          rows: [row("A")],
          exits: [{ externalId: "C", reason: "CAUGHT_UP", missedInstallments: 1, termsAmount: 100 }]
        });
        assert.deepEqual(
          t.db.exits.map((e) => [e.portfolioAccountId, e.reason]),
          [["acc-C", "CAUGHT_UP"]]
        );
        assert.equal(t.db.accounts[1]!.archivedAt, null);
        assert.equal(t.db.promises[0]!.status, "PENDING");
      });
    }

    it("does not touch accounts archived before this sync", async () => {
      const archivedAt = new Date(Date.now() - 60 * DAY);
      const t = makeDb({ accounts: [account("A"), account("B", { archivedAt })] });
      const result = await sync(t, { mode: "REPLACE", rows: [row("A")] });
      assert.equal(t.db.exits.length, 0);
      assert.equal(result.archived, 0);
      assert.equal((t.db.accounts[1]!.archivedAt as Date).getTime(), archivedAt.getTime());
    });

    it("skips an exit for an account archived before recovery tracking existed", async () => {
      const t = makeDb({
        accounts: [account("B", { archivedAt: new Date(Date.now() - 60 * DAY) })]
      });
      const result = await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "B", reason: "CAUGHT_UP", missedInstallments: 2, termsAmount: 100 }]
      });
      assert.equal(t.db.exits.length, 0);
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(result.exitsByReason.skipped, 1);
    });

    it("classifies an UNKNOWN exit that a later sync lists, recording no money", async () => {
      const exitedAt = new Date(Date.now() - 20 * DAY);
      const context = {
        hasGestion: true,
        touches: 1,
        activeCampaigns: [{ id: "c1", name: "Mora" }],
        lastTouch: {
          contactLogId: "l1",
          agentType: "SMS",
          delivery: "DELIVERED",
          path: null,
          outcome: null,
          contactedAt: new Date(exitedAt.getTime() - 2 * DAY).toISOString()
        },
        daysSinceLastTouch: 2
      };
      const t = makeDb({
        accounts: [account("A", { archivedAt: exitedAt })],
        exits: [
          {
            id: "ex-1",
            portfolioId: "p1",
            portfolioAccountId: "acc-A",
            reason: "UNKNOWN",
            exitedAt,
            previousSyncAt: new Date(exitedAt.getTime() - 7 * DAY),
            missedInstallments: 3,
            termsAmount: 100,
            context,
            classifiedAt: null,
            reenteredAt: null
          }
        ],
        promises: [
          promise("A", { status: "EXPIRED", expiredByExitId: "ex-1" }),
          promise("A", { status: "EXPIRED", expiredByExitId: "ex-older" })
        ]
      });
      const result = await sync(t, {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "A", reason: "CAUGHT_UP", missedInstallments: 2, termsAmount: 100 }]
      });
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(t.db.exits[0]!.reason, "CAUGHT_UP");
      assert.equal(t.db.exits[0]!.missedInstallments, 3);
      assert.ok(t.db.exits[0]!.classifiedAt instanceof Date);
      assert.equal(t.db.promises[0]!.status, "MET");
      assert.equal(t.db.promises[1]!.status, "EXPIRED");
      assert.equal(result.exitsByReason.classified, 1);
      assert.equal(result.exitsByReason.CAUGHT_UP, 0);
    });

    it("is a no-op, counted as skipped, when the same exit is sent again", async () => {
      const t = makeDb({ accounts: [account("A")] });
      const input = {
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "A", reason: "CAUGHT_UP", missedInstallments: 2, termsAmount: 100 }]
      };
      await sync(t, input);
      const second = await sync(t, input);
      assert.equal(t.db.exits.length, 1);
      assert.equal(second.exitsByReason.skipped, 1);
    });

    it("rejects exits for externalIds that aren't in the portfolio, writing nothing", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await assert.rejects(
        sync(t, {
          mode: "UPDATE_EXISTING",
          rows: [row("A", { missedInstallments: 1 })],
          exits: [
            { externalId: "C-1042", reason: "OTHER" },
            { externalId: "C-2200", reason: "OTHER" }
          ]
        }),
        (err: Error) => {
          assert.ok(err instanceof ValidationError);
          assert.match(err.message, /externalId\(s\) not in this portfolio: C-1042, C-2200/);
          return true;
        }
      );
      assert.equal(t.db.recoveries.length, 0);
      assert.equal(t.db.accounts[0]!.missedInstallments, 3);
    });

    it("rejects an externalId in both rows and exits", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await assert.rejects(
        sync(t, {
          mode: "UPDATE_EXISTING",
          rows: [row("A")],
          exits: [{ externalId: "A", reason: "OTHER" }]
        }),
        ValidationError
      );
      assert.equal(t.db.portfolioUpdate, null);
    });
  });

  describe("contact corrections", () => {
    const FILE_PHONE = "+18095550199";
    const FIXED_PHONE = "+18095550123";
    const corrected = () =>
      makeDb({
        accounts: [
          account("A", {
            phone: FIXED_PHONE,
            email: "file@email.com",
            contactCorrections: { phone: FILE_PHONE }
          })
        ]
      });

    for (const mode of ["UPDATE_EXISTING", "REPLACE"]) {
      for (const [sent, phone] of [
        ["the value it had before, in any format", "1 (809) 555-0199"],
        ["no value", undefined]
      ]) {
        it(`${mode}: the correction stays when the file sends ${sent}`, async () => {
          const t = corrected();
          await sync(t, { mode, rows: [row("A", { phone, email: "new@email.com" })] });
          const acc = t.db.accounts[0]!;
          assert.equal(acc.phone, FIXED_PHONE);
          assert.deepEqual(acc.contactCorrections, { phone: FILE_PHONE });
          // A field that wasn't corrected follows the file as always.
          assert.equal(acc.email, "new@email.com");
        });
      }

      it(`${mode}: any other value wins and ends the correction`, async () => {
        const t = corrected();
        await sync(t, { mode, rows: [row("A", { phone: "+18095550777" })] });
        assert.equal(t.db.accounts[0]!.phone, "+18095550777");
        assert.deepEqual(t.db.accounts[0]!.contactCorrections, {});

        await sync(t, { mode, rows: [row("A", { phone: FILE_PHONE })] });
        assert.equal(t.db.accounts[0]!.phone, FILE_PHONE);
      });
    }

    it("compares a recorded phone that isn't stored in E.164", async () => {
      const t = makeDb({
        accounts: [
          account("A", { phone: FIXED_PHONE, contactCorrections: { phone: "1 809 555 0199" } })
        ]
      });
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A", { phone: FILE_PHONE })] });
      assert.equal(t.db.accounts[0]!.phone, FIXED_PHONE);
    });

    it("a field the file had empty keeps its correction until the file brings a value", async () => {
      const t = makeDb({
        accounts: [account("A", { email: "fixed@email.com", contactCorrections: { email: null } })]
      });
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A")] });
      assert.equal(t.db.accounts[0]!.email, "fixed@email.com");

      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A", { email: "file@email.com" })] });
      assert.equal(t.db.accounts[0]!.email, "file@email.com");
      assert.deepEqual(t.db.accounts[0]!.contactCorrections, {});
    });

    it("a cleared field stays cleared while the file sends the earlier value", async () => {
      const t = makeDb({
        accounts: [account("A", { email: null, contactCorrections: { email: "file@email.com" } })]
      });
      await sync(t, { mode: "UPDATE_EXISTING", rows: [row("A", { email: "file@email.com" })] });
      assert.equal(t.db.accounts[0]!.email, null);
    });
  });

  describe("the portfolio's lastSyncedAt", () => {
    const exits = [{ externalId: "A", reason: "OTHER" }];

    for (const mode of ["APPEND_ONLY", "UPDATE_EXISTING"]) {
      it(`${mode}: a call with only exits leaves it and still updates the totals`, async () => {
        const t = makeDb({ accounts: [account("A"), account("B")] });
        await sync(t, { mode, rows: [], exits });
        assert.equal("lastSyncedAt" in t.db.portfolioUpdate!, false);
        assert.equal(t.db.portfolioUpdate?.accountCount, 1);
      });
    }

    it("REPLACE sets it even with no rows: an empty file is a snapshot", async () => {
      const t = makeDb({ accounts: [account("A")] });
      await sync(t, { mode: "REPLACE", rows: [], exits });
      assert.ok(t.db.portfolioUpdate?.lastSyncedAt instanceof Date);
    });
  });
});
