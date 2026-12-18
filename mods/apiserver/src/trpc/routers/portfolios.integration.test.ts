import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { getErrorShape, TRPCError } from "@trpc/server";
import { buildOutreachContext, localDateString, renderTemplate } from "@qcobro/common";
import { appRouter } from "../index.js";
import { createPortfolioSync } from "../../functions/portfolios/sync.js";
import type { Context } from "../context.js";

// Needs a real Postgres. Skipped unless DATABASE_URL is set.
const RUN = !!process.env.DATABASE_URL;

const FILE_PHONE = "+18095550199";
const FIXED_PHONE = "+18095550123";

describe("portfolios router (integration)", { skip: !RUN ? "no DATABASE_URL" : false }, () => {
  const prisma = new PrismaClient();
  const ws = `test-portfolios-${Date.now()}`;
  const caller = appRouter.createCaller({
    token: "tkn",
    user: { ref: "u1", accessKeyId: "us_1" },
    workspace: { accessKeyId: ws, role: "WORKSPACE_MEMBER" },
    prisma
  } as unknown as Context);

  const makePortfolio = async (name: string, workspaceRef = ws) =>
    (await prisma.portfolio.create({ data: { workspaceRef, name, clientId: name } })).id;

  after(async () => {
    await prisma.portfolio.deleteMany({ where: { workspaceRef: { startsWith: ws } } });
    await prisma.$disconnect();
  });

  describe("listAccounts", () => {
    let portfolioId: string;

    before(async () => {
      portfolioId = await makePortfolio("search");
      const other = await makePortfolio("other");
      await prisma.portfolioAccount.createMany({
        data: [
          { portfolioId, externalId: "LN-100", fullName: "Ana Pérez", phone: "+18095550123" },
          { portfolioId, externalId: "LN-200", fullName: "JUANA PEREZ", phone: "+18291110000" },
          { portfolioId, externalId: "LN-300", fullName: "Luis Muñoz", phone: null },
          { portfolioId, externalId: "LN-400", fullName: "Luis Muñoz", phone: "+18291110001" },
          {
            portfolioId,
            externalId: "LN-500",
            fullName: "Zoe Pérez",
            phone: "+18095550123",
            archivedAt: new Date()
          },
          { portfolioId: other, externalId: "LN-600", fullName: "Eva Pérez", phone: "+18095550123" }
        ]
      });
    });

    const search = async (text: string | undefined, page = {}) => {
      const { items, total } = await caller.portfolios.listAccounts({
        portfolioId,
        search: text,
        ...page
      });
      return { ids: items.map((a) => a.externalId), total };
    };

    it("finds names ignoring case and accents, never archived or from another portfolio", async () => {
      assert.deepEqual(await search("perez"), { ids: ["LN-100", "LN-200"], total: 2 });
      assert.deepEqual(await search(" PÉREZ "), { ids: ["LN-100", "LN-200"], total: 2 });
      assert.equal((await search("munoz")).total, 2);
    });

    it("finds an externalId by a part of it, without matching the digits of a phone", async () => {
      assert.deepEqual(await search("ln-1"), { ids: ["LN-100"], total: 1 });
    });

    it("finds a phone by its digits in any format", async () => {
      assert.deepEqual(await search("809 555 0123"), { ids: ["LN-100"], total: 1 });
      assert.deepEqual(await search("+1 (809) 555-0123"), { ids: ["LN-100"], total: 1 });
    });

    it("treats wildcards as text and answers an empty page when nothing matches", async () => {
      assert.deepEqual(await search("%"), { ids: [], total: 0 });
      assert.deepEqual(await search("LN-99999"), { ids: [], total: 0 });
    });

    it("total counts every match when the page is smaller", async () => {
      assert.deepEqual(await search("perez", { limit: 1 }), { ids: ["LN-100"], total: 2 });
      assert.deepEqual(await search("perez", { limit: 1, offset: 1 }), {
        ids: ["LN-200"],
        total: 2
      });
    });

    it("an empty search lists every active account by name, then id", async () => {
      const all = await caller.portfolios.listAccounts({ portfolioId, search: "  " });
      assert.equal(all.total, 4);
      const munoz = all.items.filter((a) => a.fullName === "Luis Muñoz").map((a) => a.id);
      assert.deepEqual(munoz, [...munoz].sort());
      assert.deepEqual(all, await caller.portfolios.listAccounts({ portfolioId }));
    });
  });

  describe("updateAccount", () => {
    const row = { externalId: "LN-1", fullName: "María González", outstandingBalance: 1000 };

    /** A portfolio with one account loaded by a sync, as in production. */
    async function synced(name: string) {
      const portfolioId = await makePortfolio(name);
      const sync = (fields: Record<string, unknown>) =>
        caller.portfolios.syncAccounts({
          portfolioId,
          mode: "UPDATE_EXISTING",
          rows: [{ ...row, ...fields }]
        });
      const read = () =>
        prisma.portfolioAccount.findFirstOrThrow({ where: { portfolioId, externalId: "LN-1" } });
      await sync({ phone: FILE_PHONE, email: "maria@email.com" });
      return { portfolioId, sync, read };
    }

    it("corrects the phone and nothing else, and never returns the correction record", async () => {
      const { portfolioId, read } = await synced("correct");
      const before = await read();

      const updated = await caller.portfolios.updateAccount({
        portfolioId,
        externalId: "LN-1",
        phone: "+1 (809) 555-0123"
      });

      assert.deepEqual(await read(), {
        ...before,
        phone: FIXED_PHONE,
        contactCorrections: { phone: FILE_PHONE },
        updatedAt: updated.updatedAt
      });
      assert.equal(updated.phone, FIXED_PHONE);
      assert.equal("contactCorrections" in updated, false);
      for (const search of [undefined, "maria"]) {
        const { items } = await caller.portfolios.listAccounts({ portfolioId, search });
        assert.deepEqual(items, [
          {
            ...updated,
            status: "IN_PORTFOLIO",
            originalPrincipal: 0,
            installmentAmount: 0,
            installmentFrequency: null,
            totalInstallments: 0
          }
        ]);
      }
    });

    it("a gestión's account has no correction record either", async () => {
      const { read } = await synced("gestion");
      const account = await read();
      const log = await prisma.accountContactLog.create({
        data: { portfolioAccountId: account.id, agentType: "SMS", contactedAt: new Date() }
      });
      const gestion = await caller.campaigns.contactLog.get({ id: log.id });
      assert.equal(gestion.portfolioAccount.externalId, "LN-1");
      assert.equal("contactCorrections" in gestion.portfolioAccount, false);
    });

    it("the correction outlives a sync with the old value, or none", async () => {
      const { portfolioId, sync, read } = await synced("keep");
      await caller.portfolios.updateAccount({
        portfolioId,
        externalId: "LN-1",
        phone: FIXED_PHONE,
        email: null
      });

      await sync({ phone: "1 809-555-0199", email: "maria@email.com", outstandingBalance: 500 });
      await sync({ outstandingBalance: 500 });

      const account = await read();
      assert.equal(account.phone, FIXED_PHONE);
      assert.equal(account.email, null);
      assert.equal(account.outstandingBalance, 500);
    });

    it("a new value in the file wins, and the next sync overwrites as usual", async () => {
      const { portfolioId, sync, read } = await synced("file-wins");
      await caller.portfolios.updateAccount({
        portfolioId,
        externalId: "LN-1",
        phone: FIXED_PHONE
      });

      await sync({ phone: "+18095550777" });
      assert.equal((await read()).phone, "+18095550777");
      assert.deepEqual((await read()).contactCorrections, {});

      await sync({ phone: FILE_PHONE });
      assert.equal((await read()).phone, FILE_PHONE);
    });

    it("answers BAD_REQUEST for an unknown or archived account", async () => {
      const { portfolioId, read } = await synced("missing");
      const rejects = (externalId: string) =>
        assert.rejects(
          caller.portfolios.updateAccount({ portfolioId, externalId, fullName: "Otra" }),
          (err: unknown) =>
            err instanceof TRPCError &&
            err.code === "BAD_REQUEST" &&
            err.message === `externalId: no active account "${externalId}" in this portfolio`
        );
      await rejects("LN-9");
      await caller.portfolios.syncAccounts({
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [],
        exits: [{ externalId: "LN-1", reason: "OTHER" }]
      });
      await rejects("LN-1");
      assert.equal((await read()).fullName, "María González");
    });
  });

  it("reads null loan columns as 0", async () => {
    const portfolioId = await makePortfolio("null-loan");
    const row = (externalId: string) => ({
      externalId,
      fullName: "María González",
      phone: FILE_PHONE,
      outstandingBalance: 1000
    });
    await caller.portfolios.syncAccounts({
      portfolioId,
      mode: "REPLACE",
      rows: [row("LN-1"), row("LN-2")]
    });
    await prisma.$executeRaw`
      UPDATE portfolio_accounts SET "principalAmount" = NULL, "termsAmount" = NULL,
        "termsLength" = NULL, "daysPastDue" = NULL, "missedInstallments" = NULL
      WHERE "portfolioId" = ${portfolioId}`;

    const { items } = await caller.portfolios.listAccounts({ portfolioId });
    const loan = (a: Record<string, unknown>) => [
      a.principalAmount,
      a.termsAmount,
      a.termsLength,
      a.daysPastDue,
      a.missedInstallments
    ];
    assert.deepEqual(items.map(loan), [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0]
    ]);

    const stored = await prisma.portfolioAccount.findFirstOrThrow({
      where: { portfolioId, externalId: "LN-1" }
    });
    const context = buildOutreachContext(stored, { currency: "DOP", locale: "es-DO" });
    assert.equal(
      renderTemplate(
        "{{principalAmount}} {{termsAmount}} {{termsLength}} {{daysPastDue}} {{missedInstallments}}",
        context
      ),
      "    "
    );
    assert.equal(context.isDue, false);

    // LN-2 leaves without a reason, then its exit's loan columns read as null too.
    await caller.portfolios.syncAccounts({ portfolioId, mode: "REPLACE", rows: [row("LN-1")] });
    await prisma.$executeRaw`
      UPDATE account_exits SET "missedInstallments" = NULL, "termsAmount" = NULL
      WHERE "portfolioId" = ${portfolioId}`;
    const exits = await caller.portfolios.listExits({ portfolioId });
    assert.deepEqual(
      exits.items.map((e) => [e.missedInstallments, e.termsAmount]),
      [[0, 0]]
    );

    const classified = await caller.portfolios.classifyExits({
      portfolioId,
      exits: [{ externalId: "LN-2", reason: "WRITTEN_OFF" }]
    });
    assert.equal(classified.classified, 1);
  });

  describe("sync", () => {
    const DAY = 24 * 60 * 60 * 1000;
    const entry = (externalId: string, fields: Record<string, unknown> = {}) => ({
      externalId,
      status: "IN_PORTFOLIO",
      fullName: "María Pérez",
      outstandingBalance: 8500,
      outstandingPrincipal: 6000,
      phone: FILE_PHONE,
      ...fields
    });
    const sync = (input: Record<string, unknown>) => caller.portfolios.sync(input as never);
    const stored = (portfolioId: string) =>
      prisma.portfolioAccount.findMany({ where: { portfolioId }, orderBy: { externalId: "asc" } });
    /** Every row a sync may write for the portfolio, to compare before and after a call. */
    const snapshot = async (portfolioId: string) => {
      const accounts = await stored(portfolioId);
      const ids = accounts.map((a) => a.id);
      const [exits, promises, states] = await Promise.all([
        prisma.accountExit.findMany({ where: { portfolioId }, orderBy: { id: "asc" } }),
        prisma.paymentPromise.findMany({
          where: { portfolioAccountId: { in: ids } },
          orderBy: { id: "asc" }
        }),
        prisma.campaignAccountState.findMany({ where: { portfolioAccountId: { in: ids } } })
      ]);
      return { accounts, exits, promises, states };
    };
    /** The error as the wire carries it, through the router's error formatter. */
    const wire = async (call: Promise<unknown>) => {
      try {
        await call;
      } catch (error) {
        assert.ok(error instanceof TRPCError);
        return getErrorShape({
          config: appRouter._def._config,
          error,
          type: "mutation",
          path: "portfolios.sync",
          input: undefined,
          ctx: undefined
        });
      }
      return assert.fail("expected the call to fail");
    };
    const addPromise = async (portfolioAccountId: string, dueDate: Date) => {
      const log = await prisma.accountContactLog.create({
        data: {
          portfolioAccountId,
          agentType: "SMS",
          contactedAt: new Date(),
          delivery: "DELIVERED"
        }
      });
      return prisma.paymentPromise.create({
        data: { contactLogId: log.id, portfolioAccountId, dueDate }
      });
    };
    const backdateExits = (portfolioId: string, days: number) =>
      prisma.accountExit.updateMany({
        where: { portfolioId },
        data: { exitedAt: new Date(Date.now() - days * DAY) }
      });

    it("fails a call without missingAccounts or with an unknown key, saving nothing", async () => {
      const portfolioId = await makePortfolio("sync-shape");
      const missing = await wire(sync({ portfolioId, accounts: [entry("LN-1")] }));
      assert.equal(missing.data.code, "BAD_REQUEST");
      assert.equal(missing.data.path, "portfolios.sync");
      assert.deepEqual(missing.data.validation, {
        code: "VALIDATION_ERROR",
        message: "missingAccounts: missingAccounts is required: REMOVE or KEEP",
        fieldErrors: [
          {
            field: "missingAccounts",
            code: "REQUIRED",
            message: "missingAccounts is required: REMOVE or KEEP"
          }
        ]
      });

      const unknown = await wire(
        sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [entry("LN-1", { termsAmount: 1 })]
        })
      );
      assert.deepEqual(
        unknown.data.validation?.fieldErrors.map((e) => [e.field, e.code]),
        [["accounts.0.termsAmount", "UNKNOWN_FIELD"]]
      );
      assert.equal((await stored(portfolioId)).length, 0);
    });

    it("carries the field errors of any procedure's failed validation, with its own codes", async () => {
      const shape = await wire(caller.portfolios.create({ name: "", clientId: "c" }));
      assert.equal(shape.data.validation?.fieldErrors[0].field, "name");
      assert.equal(shape.data.validation?.fieldErrors[0].code, "too_small");
    });

    it("saves 299 of 300 entries, holds the rejected one, and releases it later", async () => {
      const portfolioId = await makePortfolio("sync-reject");
      const all = Array.from({ length: 300 }, (_, i) => entry(`LN-${i}`));
      await sync({ portfolioId, missingAccounts: "REMOVE", accounts: all });

      all[7] = entry("LN-7", { outstandingBalance: -1, fullName: "Otro" });
      const result = await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: all.map((e) => ({ ...e, outstandingBalance: e === all[7] ? -1 : 7000 }))
      });
      assert.equal(result.accounts.updated, 299);
      assert.deepEqual(
        result.rejected.map((r) => [r.index, r.externalId, r.errors[0].code]),
        [[7, "LN-7", "INVALID_VALUE"]]
      );
      const held = (await stored(portfolioId)).find((a) => a.externalId === "LN-7")!;
      assert.equal(held.archivedAt, null);
      assert.equal(held.outstandingBalance, 8500);
      assert.equal(held.fullName, "María Pérez");
      assert.ok(held.syncRejectedAt);

      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-7")] });
      const released = (await stored(portfolioId)).find((a) => a.externalId === "LN-7")!;
      assert.equal(released.syncRejectedAt, null);
    });

    it("fails 300 national phones with FIELD_UNUSABLE and drops 3 of 300", async () => {
      const portfolioId = await makePortfolio("sync-phones");
      const national = Array.from({ length: 300 }, (_, i) =>
        entry(`LN-${i}`, { phone: "809-555-0123" })
      );
      const failed = await wire(sync({ portfolioId, missingAccounts: "KEEP", accounts: national }));
      assert.deepEqual(
        failed.data.validation?.fieldErrors.map((e) => [e.field, e.code]),
        [["phone", "FIELD_UNUSABLE"]]
      );
      assert.equal((await stored(portfolioId)).length, 0);

      const few = national.map((e, i) => (i < 3 ? e : { ...e, phone: FILE_PHONE }));
      const result = await sync({ portfolioId, missingAccounts: "KEEP", accounts: few });
      const dropped = result.warnings.find((w) => w.code === "VALUE_DROPPED")!;
      assert.equal(dropped.count, 3);
      assert.deepEqual(
        dropped.entries.map((e) => [e.index, e.field]),
        [
          [0, "phone"],
          [1, "phone"],
          [2, "phone"]
        ]
      );
      const accounts = await stored(portfolioId);
      assert.equal(accounts.filter((a) => a.phone === null).length, 3);
    });

    it("keeps a hand-corrected phone when the entry omits it", async () => {
      const portfolioId = await makePortfolio("sync-corrected");
      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      await caller.portfolios.updateAccount({
        portfolioId,
        externalId: "LN-1",
        phone: FIXED_PHONE
      });
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1", { phone: undefined })]
      });
      assert.equal((await stored(portfolioId))[0].phone, FIXED_PHONE);
    });

    it("stores an omitted value as null, also over a stored 0, and counts it in cleared", async () => {
      const portfolioId = await makePortfolio("sync-cleared");
      await caller.portfolios.syncAccounts({
        portfolioId,
        mode: "REPLACE",
        rows: [
          {
            externalId: "LN-1",
            fullName: "Ana",
            outstandingBalance: 100,
            daysPastDue: 12,
            termsAmount: 0
          }
        ]
      });
      const result = await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1")]
      });
      const [account] = await stored(portfolioId);
      assert.equal(account.daysPastDue, null);
      assert.equal(account.termsAmount, null);
      assert.equal(result.accounts.cleared.daysPastDue, 1);
      assert.equal(result.accounts.cleared.installmentAmount, 1);
    });

    it("expires a promise when its account leaves as UNKNOWN and reopens it when it's back in 2 days", async () => {
      const portfolioId = await makePortfolio("sync-undo");
      await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [entry("LN-1"), entry("LN-2")]
      });
      const [first] = await stored(portfolioId);
      const promise = await addPromise(first.id, new Date(Date.now() + DAY));

      const removed = await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [entry("LN-2")]
      });
      assert.equal(removed.accounts.left.UNKNOWN, 1);
      assert.equal(removed.accounts.notListed, 1);
      const expired = await prisma.paymentPromise.findUniqueOrThrow({ where: { id: promise.id } });
      assert.equal(expired.status, "EXPIRED");
      assert.ok(expired.expiredByExitId);

      // Two days later the promise is past due; it still reopens.
      await backdateExits(portfolioId, 2);
      await prisma.paymentPromise.update({
        where: { id: promise.id },
        data: { dueDate: new Date(Date.now() - DAY) }
      });
      const back = await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [entry("LN-1"), entry("LN-2")]
      });
      assert.equal(back.accounts.returned, 1);
      const reopened = await prisma.paymentPromise.findUniqueOrThrow({ where: { id: promise.id } });
      assert.deepEqual([reopened.status, reopened.expiredByExitId], ["PENDING", null]);
      const exit = await prisma.accountExit.findFirstOrThrow({ where: { portfolioId } });
      assert.ok(exit.reenteredAt);
    });

    it("refuses an empty REMOVE and accepts one with leaving entries for every account", async () => {
      const portfolioId = await makePortfolio("sync-empty");
      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      const empty = await wire(sync({ portfolioId, missingAccounts: "REMOVE", accounts: [] }));
      assert.deepEqual(
        empty.data.validation?.fieldErrors.map((e) => [e.field, e.code]),
        [["accounts", "EMPTY_REMOVE"]]
      );
      assert.equal((await stored(portfolioId))[0].archivedAt, null);

      const leaving = await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [{ externalId: "LN-1", status: "PAID_OFF", outstandingBalance: null }]
      });
      assert.equal(leaving.accounts.left.PAID_OFF, 1);
      assert.equal(leaving.accounts.inPortfolio, 0);
    });

    it("corrects an OTHER exit to CAUGHT_UP within 7 days, and refuses it 30 days later", async () => {
      const setup = async (name: string) => {
        const portfolioId = await makePortfolio(name);
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        const [account] = await stored(portfolioId);
        const promise = await addPromise(account.id, new Date(Date.now() + DAY));
        await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [{ externalId: "LN-1", status: "OTHER" }]
        });
        return { portfolioId, promise };
      };
      const caughtUp = {
        missingAccounts: "KEEP",
        accounts: [{ externalId: "LN-1", status: "CAUGHT_UP" }]
      };

      const soon = await setup("sync-correct-soon");
      await backdateExits(soon.portfolioId, 2);
      const corrected = await sync({ portfolioId: soon.portfolioId, ...caughtUp });
      assert.equal(corrected.accounts.corrected, 1);
      const met = await prisma.paymentPromise.findUniqueOrThrow({ where: { id: soon.promise.id } });
      assert.equal(met.status, "MET");
      const exit = await prisma.accountExit.findFirstOrThrow({
        where: { portfolioId: soon.portfolioId }
      });
      assert.equal(exit.reason, "CAUGHT_UP");
      assert.equal(met.expiredByExitId, exit.id);

      const late = await setup("sync-correct-late");
      await backdateExits(late.portfolioId, 30);
      const refused = await sync({ portfolioId: late.portfolioId, ...caughtUp });
      assert.equal(refused.accounts.unchanged, 1);
      assert.deepEqual(
        refused.warnings.map((w) => w.code),
        ["STATUS_NOT_CHANGED"]
      );
      const still = await prisma.paymentPromise.findUniqueOrThrow({
        where: { id: late.promise.id }
      });
      assert.equal(still.status, "EXPIRED");
    });

    it("a dry run writes nothing and returns what the call would", async () => {
      const portfolioId = await makePortfolio("sync-dry");
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1"), entry("LN-2")]
      });
      const before = await snapshot(portfolioId);
      const call = {
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [
          entry("LN-1", { outstandingBalance: 1 }),
          entry("LN-3"),
          entry("LN-4", { fullName: "" })
        ]
      };
      const dry = await sync({ ...call, dryRun: true });
      assert.deepEqual(await snapshot(portfolioId), before);
      const real = await sync(call);
      assert.deepEqual({ ...dry, dryRun: false }, real);
      assert.equal(dry.dryRun, true);
    });

    it("the same call twice: the second changes no row", async () => {
      const portfolioId = await makePortfolio("sync-twice");
      const call = {
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [
          entry("LN-1"),
          entry("LN-2", { outstandingBalance: -1 }),
          { externalId: "LN-3", status: "PAID_OFF" }
        ]
      };
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-2"), entry("LN-3"), entry("LN-4")]
      });
      await sync(call);
      const before = await snapshot(portfolioId);
      await sync(call);
      assert.deepEqual(await snapshot(portfolioId), before);
    });

    it("leaves in the portfolio exactly the accepted IN_PORTFOLIO entries and the rejected ones", async () => {
      const portfolioId = await makePortfolio("sync-remove");
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: ["LN-1", "LN-2", "LN-3", "LN-4"].map((id) => entry(id))
      });
      await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [
          entry("LN-1"),
          entry("LN-2", { status: "PAID" }),
          { externalId: "LN-3", status: "WRITTEN_OFF" },
          entry("LN-5"),
          entry("LN-6", { outstandingPrincipal: "x" })
        ]
      });
      const active = (await stored(portfolioId)).filter((a) => a.archivedAt === null);
      assert.deepEqual(
        active.map((a) => a.externalId),
        ["LN-1", "LN-2", "LN-5"]
      );
      const { items } = await caller.portfolios.listAccounts({ portfolioId, status: "UNKNOWN" });
      assert.deepEqual(
        items.map((a) => [a.externalId, a.status]),
        [["LN-4", "UNKNOWN"]]
      );
      const portfolio = await prisma.portfolio.findUniqueOrThrow({ where: { id: portfolioId } });
      assert.equal(portfolio.accountCount, 3);
      const principal = await prisma.portfolioDailyPrincipal.findMany({ where: { portfolioId } });
      assert.deepEqual(
        principal.map((p) => p.assignedPrincipal),
        [18000]
      );
    });

    it("a dry run in a fresh workspace leaves no settings row", async () => {
      const fresh = `${ws}-dry`;
      const portfolioId = await makePortfolio("sync-dry-fresh", fresh);
      const result = await createPortfolioSync(
        prisma,
        fresh
      )({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1")],
        dryRun: true
      });
      assert.equal(result.accounts.created, 1);
      assert.equal(await prisma.workspaceSettings.count({ where: { workspaceRef: fresh } }), 0);
      assert.equal((await stored(portfolioId)).length, 0);
    });

    it("syncAccounts releases an account portfolios.sync held", async () => {
      const portfolioId = await makePortfolio("sync-held-csv");
      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1", { outstandingBalance: -1 })]
      });
      assert.ok((await stored(portfolioId))[0].syncRejectedAt);
      await caller.portfolios.syncAccounts({
        portfolioId,
        mode: "UPDATE_EXISTING",
        rows: [{ externalId: "LN-1", fullName: "María Pérez", outstandingBalance: 100 }]
      });
      assert.equal((await stored(portfolioId))[0].syncRejectedAt, null);
    });

    it("a new sibling doesn't take the promises of an exit whose account came back", async () => {
      const clientId = `client-${ws}-reentered`;
      const create = async (name: string) =>
        (await prisma.portfolio.create({ data: { workspaceRef: ws, name, clientId } })).id;
      const a = await create("sync-sibling-a");
      const b = await create("sync-sibling-b");
      await sync({ portfolioId: a, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      const [account] = await stored(a);
      const promise = await addPromise(account.id, new Date(Date.now() + 3 * DAY));
      await sync({
        portfolioId: a,
        missingAccounts: "KEEP",
        accounts: [{ externalId: "LN-1", status: "OTHER" }]
      });
      // Back as a new stay: the OTHER exit is re-entered, the promise stays EXPIRED.
      await sync({ portfolioId: a, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      await sync({ portfolioId: b, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
      const after = await prisma.paymentPromise.findUniqueOrThrow({ where: { id: promise.id } });
      assert.deepEqual([after.status, after.portfolioAccountId], ["EXPIRED", account.id]);
    });

    it("lists accounts by status with the new names beside the old ones", async () => {
      const portfolioId = await makePortfolio("sync-list");
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [entry("LN-1", { installmentAmount: 2500 }), entry("LN-2")]
      });
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [{ externalId: "LN-2", status: "PAID_OFF" }]
      });
      const active = await caller.portfolios.listAccounts({ portfolioId });
      assert.deepEqual(
        active.items.map((a) => [
          a.externalId,
          a.status,
          a.termsAmount,
          a.installmentAmount,
          a.originalPrincipal,
          a.principalAmount
        ]),
        [["LN-1", "IN_PORTFOLIO", 2500, 2500, null, 0]]
      );
      const paid = await caller.portfolios.listAccounts({
        portfolioId,
        status: "PAID_OFF",
        search: "maría"
      });
      assert.deepEqual(
        paid.items.map((a) => [a.externalId, a.status]),
        [["LN-2", "PAID_OFF"]]
      );
      assert.equal(paid.total, 1);
    });

    describe("recent payments", () => {
      const TZ = "America/Santo_Domingo";
      const today = () => localDateString(new Date(), TZ);
      const ago = (days: number) => localDateString(new Date(Date.now() - days * DAY), TZ);
      const pay = (externalId: string, paymentId: string, date: string, amount = 2500) => ({
        externalId,
        paymentId,
        date,
        amount
      });
      const payments = (portfolioId: string) =>
        prisma.payment.findMany({ where: { portfolioId }, orderBy: { paymentId: "asc" } });
      /** Moves an account's entry, and its exits, `days` into the past. */
      const backdate = async (portfolioId: string, externalId: string, days: number) => {
        const account = await prisma.portfolioAccount.update({
          where: { portfolioId_externalId: { portfolioId, externalId } },
          data: { createdAt: new Date(Date.now() - days * DAY) }
        });
        return account.id;
      };
      const backdateExit = (portfolioAccountId: string, days: number) =>
        prisma.accountExit.updateMany({
          where: { portfolioAccountId },
          data: { exitedAt: new Date(Date.now() - days * DAY) }
        });

      it("starts a created account's stay at the call's own time", async () => {
        const portfolioId = await makePortfolio("pay-created-at");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        const [account] = await stored(portfolioId);
        // The same instant as the call's other writes, never the database's later now().
        assert.equal(account.createdAt.getTime(), account.lastSyncedAt?.getTime());
      });

      it("stores a payment of an account that leaves as PAID_OFF in the same call", async () => {
        const portfolioId = await makePortfolio("pay-paid-off");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        const result = await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [{ externalId: "LN-1", status: "PAID_OFF" }],
          recentPayments: [pay("LN-1", "RC-1", today())]
        });
        assert.equal(result.accounts.left.PAID_OFF, 1);
        assert.equal(result.recentPayments.created, 1);
        const [row] = await payments(portfolioId);
        assert.deepEqual(
          [row.paymentId, row.amount, row.date?.toISOString().slice(0, 10), row.source],
          ["RC-1", 2500, today(), "CLIENT"]
        );
      });

      it("stores a payment dated in the gap of an UNKNOWN exit once it is undone", async () => {
        const portfolioId = await makePortfolio("pay-undo");
        await sync({
          portfolioId,
          missingAccounts: "REMOVE",
          accounts: [entry("LN-1"), entry("LN-2")]
        });
        const id = await backdate(portfolioId, "LN-1", 30);
        await sync({ portfolioId, missingAccounts: "REMOVE", accounts: [entry("LN-2")] });
        await backdateExit(id, 2);
        const recentPayments = [pay("LN-1", "RC-1", ago(1))];

        const out = await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments
        });
        assert.equal(out.recentPayments.ignored.OUTSIDE_STAY, 1);
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        const back = await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments
        });
        assert.equal(back.recentPayments.created, 1);
        assert.equal((await payments(portfolioId)).length, 1);
      });

      for (const order of ["first, then second", "second, then first"]) {
        it(`counts a payment in the portfolio the loan was in that day (${order})`, async () => {
          const clientId = `client-${ws}-pay-${order}`;
          const create = async (name: string) =>
            (await prisma.portfolio.create({ data: { workspaceRef: ws, name, clientId } })).id;
          const first = await create(`pay-first-${order}`);
          const second = await create(`pay-second-${order}`);
          // The loan enters the first portfolio on day 0 and moves to the second on day 10.
          await sync({
            portfolioId: first,
            missingAccounts: "KEEP",
            accounts: [entry("LN-1"), entry("LN-2")]
          });
          const id = await backdate(first, "LN-1", 20);
          await sync({ portfolioId: first, missingAccounts: "REMOVE", accounts: [entry("LN-2")] });
          await backdateExit(id, 10);
          await sync({ portfolioId: second, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
          await backdate(second, "LN-1", 10);

          // Day 5 and day 15; the same list goes to both portfolios.
          const recentPayments = [pay("LN-1", "RC-5", ago(15)), pay("LN-1", "RC-15", ago(5))];
          const send = (portfolioId: string) =>
            sync({ portfolioId, missingAccounts: "KEEP", accounts: [], recentPayments });
          const calls = order === "first, then second" ? [first, second] : [second, first];
          for (const portfolioId of calls) {
            const result = await send(portfolioId);
            assert.deepEqual(
              [result.recentPayments.created, result.recentPayments.ignored.OUTSIDE_STAY],
              [1, 1]
            );
          }
          assert.deepEqual(
            (await payments(first)).map((p) => p.paymentId),
            ["RC-5"]
          );
          assert.deepEqual(
            (await payments(second)).map((p) => p.paymentId),
            ["RC-15"]
          );
        });
      }

      it("keeps one row per account and paymentId under a retry", async () => {
        const portfolioId = await makePortfolio("pay-retry");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        await backdate(portfolioId, "LN-1", 30);
        const call = {
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments: [pay("LN-1", "RC-1", ago(2)), pay("LN-1", "console-7", ago(1))]
        };
        await sync(call);
        const again = await sync(call);
        assert.deepEqual([again.recentPayments.created, again.recentPayments.unchanged], [0, 2]);
        const rows = await payments(portfolioId);
        assert.deepEqual(rows.map((p) => [p.paymentId, p.source]).sort(), [
          ["RC-1", "CLIENT"],
          ["console-7", "CONSOLE"]
        ]);
        const rc1 = rows.find((p) => p.paymentId === "RC-1")!;
        await assert.rejects(
          prisma.payment.create({
            data: {
              portfolioId,
              portfolioAccountId: rc1.portfolioAccountId,
              paymentId: "RC-1",
              date: new Date(),
              amount: 1
            }
          }),
          { code: "P2002" }
        );
        await assert.rejects(
          prisma.$executeRaw`UPDATE payments SET amount = 0 WHERE id = ${rc1.id}`,
          /payments_amount_check/
        );
      });

      it("corrects, voids and keeps a payment voided, and a dry run writes none of it", async () => {
        const portfolioId = await makePortfolio("pay-void");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        await backdate(portfolioId, "LN-1", 30);
        const send = (recentPayments: unknown[], dryRun = false) =>
          sync({ portfolioId, missingAccounts: "KEEP", accounts: [], recentPayments, dryRun });

        await send([
          pay("LN-1", "RC-1", ago(2), 2500),
          { externalId: "LN-1", paymentId: "RC-2", voided: true }
        ]);
        const dry = await send([pay("LN-1", "RC-1", ago(2), 3000)], true);
        assert.equal(dry.recentPayments.updated, 1);
        assert.equal((await payments(portfolioId))[0].amount, 2500);

        const corrected = await send([pay("LN-1", "RC-1", ago(2), 3000)]);
        assert.equal(corrected.recentPayments.updated, 1);
        const voided = await send([{ externalId: "LN-1", paymentId: "RC-1", voided: true }]);
        assert.equal(voided.recentPayments.voided, 1);
        const resent = await send([pay("LN-1", "RC-1", ago(2)), pay("LN-1", "RC-2", ago(2))]);
        assert.equal(resent.recentPayments.ignored.VOIDED, 2);

        const rows = await payments(portfolioId);
        assert.deepEqual(
          rows.map((p) => [p.paymentId, p.amount, p.voidedAt !== null]),
          [
            ["RC-1", 3000, true],
            ["RC-2", null, true]
          ]
        );
      });

      it("rejects a payment dated tomorrow, and saves the rest", async () => {
        const portfolioId = await makePortfolio("pay-future");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        const tomorrow = localDateString(new Date(Date.now() + DAY), TZ);
        const result = await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments: [pay("LN-1", "RC-1", tomorrow), pay("LN-1", "RC-2", today())]
        });
        assert.deepEqual(
          result.rejected.map((r) => [r.list, r.index, r.paymentId, r.errors[0].code]),
          [["recentPayments", 0, "RC-1", "FUTURE_DATE"]]
        );
        assert.equal(result.recentPayments.created, 1);
      });

      it("changes no account with KEEP and only payments", async () => {
        const portfolioId = await makePortfolio("pay-keep");
        await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [entry("LN-1"), entry("LN-2")]
        });
        const before = await snapshot(portfolioId);
        await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments: [pay("LN-1", "RC-1", today()), pay("LN-9", "RC-2", today())]
        });
        assert.deepEqual(await snapshot(portfolioId), before);
      });

      it("removes as UNKNOWN an account whose only mention is a payment", async () => {
        const portfolioId = await makePortfolio("pay-remove");
        await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [entry("LN-1"), entry("LN-2")]
        });
        const result = await sync({
          portfolioId,
          missingAccounts: "REMOVE",
          accounts: [entry("LN-2")],
          recentPayments: [pay("LN-1", "RC-1", today())]
        });
        assert.equal(result.accounts.left.UNKNOWN, 1);
        // It left today, so today is still in its stay.
        assert.equal(result.recentPayments.created, 1);
        const exit = await prisma.accountExit.findFirstOrThrow({ where: { portfolioId } });
        assert.equal(exit.reason, "UNKNOWN");
      });

      it("counts the stored payment in recovery.summary", async () => {
        const portfolioId = await makePortfolio("pay-summary");
        await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("LN-1")] });
        await backdate(portfolioId, "LN-1", 30);
        const period = { from: ago(30), to: today(), portfolioId };
        const before = await caller.recovery.summary(period);
        await sync({
          portfolioId,
          missingAccounts: "KEEP",
          accounts: [],
          recentPayments: [pay("LN-1", "RC-1", ago(1), 9000)]
        });
        assert.equal((await payments(portfolioId)).length, 1);
        const after = await caller.recovery.summary(period);
        assert.equal(before.withoutGestion + before.recovered, 0);
        assert.equal(after.withoutGestion, 9000);
        assert.equal(after.withoutGestionCount, 1);
      });
    });
  });
});
