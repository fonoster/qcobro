import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { buildOutreachContext, renderTemplate } from "@qcobro/common";
import { appRouter } from "../index.js";
import type { Context } from "../context.js";
import { integrationSkip } from "../../integrationSkip.js";

// Needs a real Postgres. Skipped unless DATABASE_URL is set.
const SKIP = integrationSkip();

const FILE_PHONE = "+18095550199";
const FIXED_PHONE = "+18095550123";

describe("portfolios router (integration)", { skip: SKIP }, () => {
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
        assert.deepEqual(items, [updated]);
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
      "0 0 0 0 0"
    );
    assert.equal(context.isDue, false);

    // LN-2 leaves without a reason, then its exit's loan columns read as null too.
    await caller.portfolios.syncAccounts({ portfolioId, mode: "REPLACE", rows: [row("LN-1")] });
    await prisma.$executeRaw`
      UPDATE account_exits SET "missedInstallments" = NULL, "termsAmount" = NULL
      WHERE "portfolioId" = ${portfolioId}`;
    const exits = await caller.portfolios.listExits({ portfolioId });
    assert.deepEqual(
      exits.items.map((e) => [e.missedInstallments, e.termsAmount, e.amountIfRecovered]),
      [[0, 0, 0]]
    );

    const classified = await caller.portfolios.classifyExits({
      portfolioId,
      exits: [{ externalId: "LN-2", reason: "WRITTEN_OFF" }]
    });
    assert.equal(classified.classified, 1);
  });
});
