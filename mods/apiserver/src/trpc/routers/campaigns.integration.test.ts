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
    await prisma.portfolio.deleteMany({ where: { workspaceRef: { in: [mine, theirs] } } });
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
});
