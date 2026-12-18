import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { EmulatedOutboundCallClient } from "../../engine/emulators.js";
import { appRouter } from "../index.js";
import type { Context } from "../context.js";
import { integrationSkip } from "../../integrationSkip.js";

// Needs a real Postgres. Skipped unless DATABASE_URL is set.
const SKIP = integrationSkip();

describe("outreach router (integration)", { skip: SKIP }, () => {
  const prisma = new PrismaClient();
  const ws = `test-outreach-${Date.now()}`;

  after(async () => {
    await prisma.portfolio.deleteMany({ where: { workspaceRef: ws } });
    await prisma.agentTemplate.deleteMany({ where: { workspaceRef: ws } });
    await prisma.$disconnect();
  });

  it("a manual pre-recorded call dispatches with its template's voice", async () => {
    const template = await prisma.agentTemplate.create({
      data: {
        workspaceRef: ws,
        name: "Pre-recorded agent",
        type: "VOICE_PRERECORDED",
        voicePrerecordedConfig: {
          create: {
            fonosterAppName: "shared",
            voice: "v-clara",
            script: "Hola {{firstName}}",
            language: "es-419"
          }
        }
      }
    });
    const portfolio = await prisma.portfolio.create({
      data: { workspaceRef: ws, name: "PF", clientId: `cli-${ws}` }
    });
    const account = await prisma.portfolioAccount.create({
      data: {
        portfolioId: portfolio.id,
        externalId: `A-${ws}`,
        fullName: "Eva Luna",
        phone: "+15550100"
      }
    });
    const voice = new EmulatedOutboundCallClient();
    const caller = appRouter.createCaller({
      token: "tkn",
      user: { ref: "u1", accessKeyId: "us_1" },
      workspace: { accessKeyId: ws, role: "WORKSPACE_MEMBER" },
      prisma,
      outboundCallClient: voice,
      fonosterNumbers: ["+15550008888"],
      fonosterVoices: [
        { id: "v-clara", name: "Clara", language: "es", gender: "female", provider: "google" }
      ],
      twilioFromNumbers: [],
      fonosterPrerecordedAppRef: "app-prerecorded",
      currency: "DOP",
      locale: "es-DO"
    } as unknown as Context);

    await caller.outreach.dispatch({
      portfolioAccountId: account.id,
      agentTemplateId: template.id
    });

    assert.equal(voice.calls.length, 1);
    assert.equal(voice.calls[0].appRef, "app-prerecorded");
    assert.equal(voice.calls[0].metadata?.voice, "google/v-clara");
  });

  it("doesn't contact an account that left its portfolio", async () => {
    const template = await prisma.agentTemplate.create({
      data: {
        workspaceRef: ws,
        name: "SMS agent",
        type: "SMS",
        smsConfig: { create: { messageBody: "Hola" } }
      }
    });
    const portfolio = await prisma.portfolio.create({
      data: { workspaceRef: ws, name: "PF archived", clientId: `cli-archived-${ws}` }
    });
    const account = await prisma.portfolioAccount.create({
      data: {
        portfolioId: portfolio.id,
        externalId: `B-${ws}`,
        fullName: "Eva Luna",
        phone: "+15550100",
        archivedAt: new Date()
      }
    });
    // No SMS client in the context: reaching the dispatch would fail with another error.
    const caller = appRouter.createCaller({
      token: "tkn",
      user: { ref: "u1", accessKeyId: "us_1" },
      workspace: { accessKeyId: ws, role: "WORKSPACE_MEMBER" },
      prisma
    } as unknown as Context);

    await assert.rejects(
      caller.outreach.dispatch({ portfolioAccountId: account.id, agentTemplateId: template.id }),
      (err: unknown) => err instanceof TRPCError && err.code === "CONFLICT"
    );
    assert.equal(
      await prisma.accountContactLog.count({ where: { portfolioAccountId: account.id } }),
      0
    );
  });
});
