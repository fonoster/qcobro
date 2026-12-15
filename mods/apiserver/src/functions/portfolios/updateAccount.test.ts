import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ValidationError, type UpdateAccountClient } from "@qcobro/common";
import { createUpdateAccount } from "./updateAccount.js";

type Row = Record<string, unknown>;

function makeDb(stored: Row | null) {
  const calls: string[] = [];
  const updates: { where: Row; data: Row; omit: Row }[] = [];
  let timeout: number | undefined;
  const tx = {
    $queryRaw: async (query: TemplateStringsArray) => {
      calls.push(query.join("?").includes("FOR UPDATE") ? "lock" : "query");
    },
    portfolioAccount: {
      findFirst: async (args: { where: Row }) => {
        calls.push("read");
        assert.deepEqual(args.where, {
          portfolioId: "p1",
          externalId: "LN-78452",
          archivedAt: null
        });
        return stored;
      },
      update: async (args: { where: Row; data: Row; omit: Row }) => {
        calls.push("write");
        updates.push(args);
        return { ...stored, ...args.data };
      }
    }
  };
  const client = {
    $transaction: async (fn: (t: unknown) => Promise<unknown>, options?: { timeout?: number }) => {
      timeout = options?.timeout;
      return fn(tx);
    }
  } as unknown as UpdateAccountClient;
  const update = (fields: Row) =>
    createUpdateAccount(client)({ portfolioId: "p1", externalId: "LN-78452", ...fields });
  return { update, calls, updates, timeout: () => timeout };
}

const ACCOUNT = {
  id: "a1",
  fullName: "María González",
  phone: "+18095550199",
  email: "maria@email.com",
  contactCorrections: {}
};

describe("updateAccount", () => {
  it("locks the portfolio before reading the account, with the sync's timeout", async () => {
    const db = makeDb(ACCOUNT);
    await db.update({ phone: "+18095550123" });
    assert.deepEqual(db.calls, ["lock", "read", "write"]);
    assert.equal(db.timeout(), 60_000);
  });

  it("writes only the fields sent, and records the value the file had", async () => {
    const db = makeDb(ACCOUNT);
    await db.update({ phone: "+1 (809) 555-0123" });
    assert.deepEqual(db.updates, [
      {
        where: { id: "a1" },
        data: { phone: "+18095550123", contactCorrections: { phone: "+18095550199" } },
        omit: { contactCorrections: true }
      }
    ]);
  });

  it("a second correction keeps the first recorded value, even when it was null", async () => {
    const db = makeDb({
      ...ACCOUNT,
      contactCorrections: { phone: "+18095550000", email: null }
    });
    await db.update({ phone: "+18095550123", email: "otra@email.com" });
    assert.deepEqual(db.updates[0]!.data.contactCorrections, {
      phone: "+18095550000",
      email: null
    });
  });

  it("null clears a field", async () => {
    const db = makeDb(ACCOUNT);
    await db.update({ email: null });
    assert.deepEqual(db.updates[0]!.data, {
      email: null,
      contactCorrections: { email: "maria@email.com" }
    });
  });

  it("rejects an unknown or archived account, writing nothing", async () => {
    const db = makeDb(null);
    await assert.rejects(
      db.update({ fullName: "Ana" }),
      (err: unknown) =>
        err instanceof ValidationError &&
        err.message === 'externalId: no active account "LN-78452" in this portfolio'
    );
    assert.deepEqual(db.updates, []);
  });

  it("rejects invalid input before opening a transaction", async () => {
    const db = makeDb(ACCOUNT);
    await assert.rejects(db.update({ phone: "809 301" }), ValidationError);
    assert.deepEqual(db.calls, []);
  });
});
