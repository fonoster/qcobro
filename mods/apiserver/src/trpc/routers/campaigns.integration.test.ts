import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { appRouter } from "../index.js";
import type { Context } from "../context.js";
import { integrationSkip } from "../../integrationSkip.js";

// Needs a real Postgres. Skipped unless DATABASE_URL is set.
const SKIP = integrationSkip();

describe("campaigns.contactLog.create (integration)", { skip: SKIP }, () => {
  const prisma = new PrismaClient();
  const stamp = Date.now();
  const mine = `test-gestion-create-${stamp}`;
  const theirs = `test-gestion-create-other-${stamp}`;
  const caller = appRouter.createCaller({
    token: "tkn",
    user: { ref: "u1", accessKeyId: "us_1" },
    workspace: { accessKeyId: mine, role: "WORKSPACE_MEMBER" },
    prisma,
    timezone: "UTC"
  } as unknown as Context);

  after(async () => {
    const workspaceRef = { in: [mine, theirs] };
    await prisma.campaign.deleteMany({ where: { workspaceRef } });
    await prisma.portfolio.deleteMany({ where: { workspaceRef } });
    await prisma.agentTemplate.deleteMany({ where: { workspaceRef } });
    await prisma.$disconnect();
  });

  const accountIn = async (workspaceRef: string) => {
    const portfolio = await prisma.portfolio.create({
      data: { workspaceRef, name: "PF", clientId: `cli-${workspaceRef}` }
    });
    return prisma.portfolioAccount.create({
      data: { portfolioId: portfolio.id, externalId: "LN-1", fullName: "Eva Luna" }
    });
  };
  const create = (portfolioAccountId: string) =>
    caller.campaigns.contactLog.create({
      portfolioAccountId,
      agentType: "SMS",
      contactedAt: new Date().toISOString(),
      delivery: "DELIVERED"
    });
  const isNotFound = (err: unknown) => err instanceof TRPCError && err.code === "NOT_FOUND";

  it("records a gestión on an account of the caller's workspace", async () => {
    const account = await accountIn(mine);
    const gestion = await create(account.id);
    assert.equal(gestion.portfolioAccountId, account.id);
  });

  it("answers NOT_FOUND for another workspace's account and writes nothing", async () => {
    const account = await accountIn(theirs);
    await assert.rejects(create(account.id), isNotFound);
    assert.equal(
      await prisma.accountContactLog.count({ where: { portfolioAccountId: account.id } }),
      0
    );
  });

  it("answers NOT_FOUND for an unknown account", async () => {
    await assert.rejects(create(`missing-${stamp}`), isNotFound);
  });

  describe("the other ids must be the caller's workspace's too", () => {
    const createWith = (portfolioAccountId: string, ids: Record<string, string>) =>
      caller.campaigns.contactLog.create({
        portfolioAccountId,
        agentType: "SMS",
        contactedAt: new Date().toISOString(),
        delivery: "DELIVERED",
        ...ids
      });
    const templateIn = (workspaceRef: string) =>
      prisma.agentTemplate.create({ data: { workspaceRef, name: "SMS", type: "SMS" } });
    const writesNothing = async (accountId: string) =>
      assert.equal(
        await prisma.accountContactLog.count({ where: { portfolioAccountId: accountId } }),
        0
      );

    it("campaignId", async () => {
      const account = await accountIn(mine);
      const template = await templateIn(theirs);
      const campaign = await prisma.campaign.create({
        data: {
          workspaceRef: theirs,
          name: "C",
          agentTemplateId: template.id,
          startDate: new Date("2026-06-01T00:00:00Z"),
          endDate: new Date("2026-12-31T00:00:00Z"),
          startTime: "08:00",
          endTime: "18:00",
          daysOfWeek: [1, 2, 3, 4, 5],
          maxAttemptsPerAccount: 3,
          maxAttemptsPerDay: 1
        }
      });
      await assert.rejects(createWith(account.id, { campaignId: campaign.id }), isNotFound);
      await writesNothing(account.id);
    });

    it("agentTemplateId", async () => {
      const account = await accountIn(mine);
      const template = await templateIn(theirs);
      await assert.rejects(createWith(account.id, { agentTemplateId: template.id }), isNotFound);
      await writesNothing(account.id);
    });

    it("paymentPromiseId", async () => {
      const account = await accountIn(mine);
      const foreign = await accountIn(theirs);
      const log = await prisma.accountContactLog.create({
        data: { portfolioAccountId: foreign.id, agentType: "SMS", contactedAt: new Date() }
      });
      const promise = await prisma.paymentPromise.create({
        data: {
          contactLogId: log.id,
          portfolioAccountId: foreign.id,
          dueDate: new Date("2026-12-31T00:00:00Z")
        }
      });
      await assert.rejects(createWith(account.id, { paymentPromiseId: promise.id }), isNotFound);
      await writesNothing(account.id);
      const after = await prisma.paymentPromise.findUniqueOrThrow({ where: { id: promise.id } });
      assert.equal(after.status, "PENDING");
    });

    it("accepts ids of the caller's workspace", async () => {
      const account = await accountIn(mine);
      const template = await templateIn(mine);
      const gestion = await createWith(account.id, { agentTemplateId: template.id });
      assert.equal(gestion.portfolioAccountId, account.id);
    });
  });
});
