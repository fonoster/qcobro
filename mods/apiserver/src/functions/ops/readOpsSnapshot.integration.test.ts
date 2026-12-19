import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { integrationSkip } from "../../integrationSkip.js";
import { createReadOpsSnapshot } from "./readOpsSnapshot.js";

// Set far ahead, so no seeded row falls in the windows. 02:00 UTC is still the 14th in Santo Domingo.
const now = new Date("2090-06-15T02:00:00Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const day = (date: string) => new Date(`${date}T00:00:00Z`);

describe("readOpsSnapshot (integration)", { skip: integrationSkip() }, () => {
  const prisma = new PrismaClient();
  const workspaceRef = `WO${randomUUID()}`;
  const ids = { agent: randomUUID(), portfolio: randomUUID(), campaign: randomUUID() };
  const accountId = randomUUID();
  const read = createReadOpsSnapshot(prisma, {
    callsStatus: async () => "paused",
    engine: { enabled: true, tickSeconds: 60 },
    billing: undefined,
    now: () => now
  });
  let baseline: Awaited<ReturnType<typeof read>>;

  const gestion = (data: Partial<Prisma.AccountContactLogUncheckedCreateInput>) =>
    prisma.accountContactLog.create({
      data: {
        portfolioAccountId: accountId,
        agentType: "VOICE_AI",
        contactedAt: ago(5),
        delivery: "DELIVERED",
        ...data
      }
    });

  const cleanUp = async () => {
    await prisma.engineEvent.deleteMany({ where: { workspaceRef } });
    await prisma.campaign.deleteMany({ where: { workspaceRef } });
    await prisma.portfolio.deleteMany({ where: { workspaceRef } });
    await prisma.agentTemplate.deleteMany({ where: { workspaceRef } });
    await prisma.workspaceSettings.deleteMany({ where: { workspaceRef } });
  };

  before(async () => {
    baseline = await read();
    await prisma.workspaceSettings.create({
      data: { workspaceRef, currency: "DOP", timezone: "America/Santo_Domingo" }
    });
    await prisma.agentTemplate.create({
      data: { id: ids.agent, workspaceRef, name: "Agente", type: "VOICE_AI" }
    });
    await prisma.portfolio.create({
      data: {
        id: ids.portfolio,
        workspaceRef,
        name: "Consumo",
        clientId: "cliente",
        createdAt: ago(1000),
        lastSyncedAt: ago(50)
      }
    });
    await prisma.portfolioAccount.create({
      data: {
        id: accountId,
        portfolioId: ids.portfolio,
        externalId: "LN-1",
        fullName: "Ana Pérez",
        createdAt: ago(1000)
      }
    });
    const schedule = {
      workspaceRef,
      agentTemplateId: ids.agent,
      startDate: ago(1000),
      startTime: "08:00",
      endTime: "18:00",
      daysOfWeek: [1],
      maxAttemptsPerAccount: 1,
      maxAttemptsPerDay: 1
    };
    await prisma.campaign.create({
      data: {
        ...schedule,
        id: ids.campaign,
        name: "Activa",
        portfolios: { create: { portfolioId: ids.portfolio } }
      }
    });
    await prisma.campaign.create({
      data: { ...schedule, name: "Rota", status: "PAUSED", pauseReason: "AUTO_ERROR_THRESHOLD" }
    });
  });

  after(async () => {
    await cleanUp();
    await prisma.$disconnect();
  });

  it("counts a day's gestiones, and leaves out what is older or a correction", async () => {
    const kept = await gestion({ path: "ENGAGED", outcome: "PAYMENT_PROMISE" });
    await gestion({ delivery: "FAILED", deliveryReason: "NO_ANSWER" });
    await gestion({ agentType: "SMS", delivery: "DISPATCHED" });
    await gestion({ contactedAt: ago(30) });
    await gestion({ correctedEntryId: kept.id });
    await prisma.paymentPromise.create({
      data: {
        contactLogId: kept.id,
        portfolioAccountId: accountId,
        dueDate: day("2090-06-14"),
        createdAt: ago(5)
      }
    });

    const { gestiones } = await read();
    assert.deepEqual(gestiones, {
      h24: 3,
      delivered_24h: 1,
      failed_24h: 1,
      engaged_24h: 1,
      promises_24h: 1,
      channels_24h: [
        { channel: "VOICE_AI", total: 2, delivered: 1, failed: 1 },
        { channel: "SMS", total: 1, delivered: 0, failed: 0 }
      ],
      daily: [...new Array<number>(12).fill(0), 1, 3]
    });
  });

  it("adds up payments con gestión in the workspace's currency and local day", async () => {
    const payment = (paymentId: string, date: string, amount: number) => ({
      portfolioId: ids.portfolio,
      portfolioAccountId: accountId,
      paymentId,
      date: day(date),
      amount
    });
    await prisma.payment.createMany({
      data: [
        payment("today", "2090-06-14", 1000),
        // Before the first gestión, so sin gestión.
        payment("before", "2090-06-10", 400),
        payment("old", "2090-06-07", 900)
      ]
    });
    const { recovered } = await read();
    assert.deepEqual(recovered, {
      currencies: [{ currency: "DOP", d7: 1000, today: 1000 }],
      payments_7d: 2,
      with_gestion_7d: 1,
      promises_due_today: 1
    });
  });

  it("opens an alert for each problem", async () => {
    await gestion({ delivery: "DISPATCHED", providerRef: randomUUID(), contactedAt: ago(2) });
    for (let i = 0; i < 20; i++) {
      await gestion({
        agentType: "EMAIL",
        delivery: "FAILED",
        deliveryReason: "REJECTED",
        contactedAt: ago(0.5)
      });
    }
    await prisma.engineEvent.createMany({
      data: Array.from({ length: 6 }, (_, i) => ({
        id: randomUUID(),
        kind: "DISPATCH_FAILED" as const,
        at: ago(0.5),
        workspaceRef,
        channel: "SMS",
        payload: { errorClass: i < 5 ? "SYSTEM_ERROR" : "DELIVERY_REJECTED" }
      }))
    });
    const snapshot = await read();
    const alert = (kind: string, name?: string) =>
      snapshot.alerts.find((a) => a.kind === kind && (name === undefined || a.name === name));
    assert.ok(alert("engine_stopped"));
    assert.ok(alert("calls_paused"));
    assert.ok(alert("auto_paused", "Rota"));
    assert.equal(alert("provider_errors")?.count, 5);
    assert.equal(alert("channel_failing")?.key, "EMAIL");
    assert.equal(alert("no_results")?.count, 1);
    assert.equal(alert("sync_late", "Consumo")?.key, ids.portfolio);
  });

  it("counts campaigns, portfolios and workspaces, and no billing when it is off", async () => {
    const { campaigns, customers } = await read();
    assert.equal(campaigns.active - baseline.campaigns.active, 1);
    assert.equal(campaigns.auto_paused - baseline.campaigns.auto_paused, 1);
    assert.equal(campaigns.paused, baseline.campaigns.paused);
    assert.equal(campaigns.accounts - baseline.campaigns.accounts, 1);
    assert.equal(customers.workspaces - baseline.customers.workspaces, 1);
    assert.equal(customers.active_7d, 1);
    assert.equal(customers.billing, false);
  });
});
