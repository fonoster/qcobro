import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import {
  billingConfigSchema,
  DispatchError,
  evaluate,
  evaluationParametersSchema,
  type BillingConfig,
  type EngineEvent,
  type SmsClient
} from "@qcobro/common";
import { createEngine } from "./engine.js";
import { createPrismaEngineClient } from "./prismaEngineClient.js";
import { createEngineRunner } from "./runner.js";
import { createEventPruner } from "./eventSink.js";
import { createPortfolioSync } from "../functions/portfolios/sync.js";
import {
  EmulatedOutboundCallClient,
  EmulatedSmsClient,
  InMemoryEngineEventSink
} from "./emulators.js";
import { integrationSkip } from "../integrationSkip.js";

// Integration tests need a real Postgres. Skipped unless DATABASE_URL is set
// (in the dev container: `postgresql://qcobro:qcobro@postgres:5432/qcobro?schema=public`).
const SKIP = integrationSkip();

const NOW = new Date("2026-06-23T15:00:00Z"); // Tue 09:00 local — inside the window

describe("campaigns engine (integration)", { skip: SKIP }, () => {
  const prisma = new PrismaClient();
  const ws = `test-engine-${Date.now()}`;
  const tag = Math.random().toString(36).slice(2, 8);

  const phone = (n: number) => `+1555${tag}${String(n).padStart(2, "0")}`;

  async function seedCampaign(opts: { maxPerDay: number; accounts: number }) {
    const tmpl = await prisma.agentTemplate.create({
      data: {
        workspaceRef: ws,
        name: "SMS agent",
        type: "SMS",
        smsConfig: { create: { messageBody: "Hola {{firstName}}" } }
      }
    });
    const pf = await prisma.portfolio.create({
      data: { workspaceRef: ws, name: "PF", clientId: `cli-${tag}` }
    });
    for (let i = 0; i < opts.accounts; i++) {
      await prisma.portfolioAccount.create({
        data: {
          portfolioId: pf.id,
          externalId: `A-${tag}-${i}`,
          fullName: `Account ${i}`,
          phone: phone(i)
        }
      });
    }
    const camp = await prisma.campaign.create({
      data: {
        workspaceRef: ws,
        name: "Campaign",
        agentTemplateId: tmpl.id,
        status: "ACTIVE",
        startDate: new Date("2026-06-01T00:00:00Z"),
        endDate: new Date("2026-12-31T00:00:00Z"),
        startTime: "08:00",
        endTime: "18:00",
        daysOfWeek: [1, 2, 3, 4, 5],
        maxAttemptsPerAccount: 3,
        maxAttemptsPerDay: opts.maxPerDay,
        portfolios: { create: [{ portfolioId: pf.id }] }
      }
    });
    return { campaignId: camp.id };
  }

  function makeEngine(
    sms: SmsClient,
    opts: {
      perTickMax?: number;
      billing?: BillingConfig;
      consecutiveSystemErrorPauseThreshold?: number;
      voice?: EmulatedOutboundCallClient;
      now?: Date;
    } = {}
  ) {
    return createEngine({
      db: createPrismaEngineClient(prisma),
      reserveRecordClient: prisma,
      outboundCallClient: opts.voice ?? null,
      smsClient: sms,
      fonosterNumbers: opts.voice ? ["+15550008888"] : [],
      fonosterVoices: [
        { id: "v-clara", name: "Clara", language: "es", gender: "female", provider: "google" }
      ],
      twilioFromNumbers: ["+15550009999"],
      fonosterPrerecordedAppRef: opts.voice ? "app-prerecorded" : null,
      clock: { now: () => opts.now ?? NOW },
      voicePerMinute: opts.voice ? 60 : 0,
      smsPerMinute: 60,
      emailPerMinute: 0,
      whatsAppPerMinute: 0,
      resolveWhatsApp: async () => null,
      tickSeconds: 60,
      consecutiveSystemErrorPauseThreshold: opts.consecutiveSystemErrorPauseThreshold ?? 10,
      perTickMax: opts.perTickMax,
      billing: opts.billing
    });
  }

  /** Judge parameters mirroring the engine wiring above. */
  const judgeParams = (thresholds: { livenessTicks?: number } = {}) =>
    evaluationParametersSchema.parse({
      tickSeconds: 60,
      ratesPerMinute: { voice: 0, sms: 60, email: 0, whatsApp: 0 },
      thresholds
    });

  const invariant = (events: EngineEvent[], id: string, thresholds = {}) =>
    evaluate(events, judgeParams(thresholds)).invariants.find((i) => i.id === id);

  const mine = (sms: EmulatedSmsClient) => sms.messages.filter((m) => m.to.includes(tag));

  // IDs of other ACTIVE campaigns we temporarily pause to isolate the test — restored
  // in `after` so the test never leaves the dev DB's real/seeded campaigns paused.
  let pausedByTest: string[] = [];

  before(async () => {
    const others = await prisma.campaign.findMany({
      where: { status: "ACTIVE", workspaceRef: { not: ws } },
      select: { id: true }
    });
    pausedByTest = others.map((c) => c.id);
    if (pausedByTest.length > 0) {
      await prisma.campaign.updateMany({
        where: { id: { in: pausedByTest } },
        data: { status: "PAUSED" }
      });
    }
  });

  after(async () => {
    await prisma.ledgerEntry.deleteMany({ where: { workspaceRef: ws } });
    await prisma.usageRecord.deleteMany({ where: { workspaceRef: ws } });
    await prisma.workspaceBilling.deleteMany({ where: { workspaceRef: ws } });
    await prisma.billingAccount.deleteMany({ where: { createdFromUserRef: ws } });
    await prisma.campaign.deleteMany({ where: { workspaceRef: ws } });
    await prisma.portfolio.deleteMany({ where: { workspaceRef: ws } });
    await prisma.agentTemplate.deleteMany({ where: { workspaceRef: ws } });
    // Restore exactly the campaigns we paused for isolation.
    if (pausedByTest.length > 0) {
      await prisma.campaign.updateMany({
        where: { id: { in: pausedByTest } },
        data: { status: "ACTIVE" }
      });
    }
    await prisma.$disconnect();
  });

  it("dispatches eligible accounts and records one gestión each", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 2 });
    const sms = new EmulatedSmsClient();

    const report = await makeEngine(sms).tick();

    assert.equal(mine(sms).length, 2, "two SMS dispatched");
    const cr = report.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(cr?.dispatched, 2);

    const states = await prisma.campaignAccountState.findMany({ where: { campaignId } });
    assert.equal(states.length, 2);
    assert.ok(states.every((s) => s.attemptCount === 1 && s.attemptsToday === 1));

    const logs = await prisma.accountContactLog.findMany({ where: { campaignId } });
    assert.equal(logs.length, 2);
    assert.ok(logs.every((l) => l.providerRef && l.providerRef.startsWith("sim-sms-")));
  });

  it("renders the account's loan fields in the campaign's message", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });
    const template = await prisma.agentTemplate.create({
      data: {
        workspaceRef: ws,
        name: "SMS loan fields",
        type: "SMS",
        smsConfig: {
          create: {
            messageBody:
              "{{daysPastDue}}|{{missedInstallments}}|{{installmentAmount}}|{{outstandingPrincipal}}|{{customerSegment}}|{{lastPaymentAmount}}"
          }
        }
      }
    });
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { agentTemplateId: template.id }
    });
    const account = await prisma.portfolioAccount.findFirstOrThrow({
      where: { portfolio: { campaignLinks: { some: { campaignId } } } }
    });
    await prisma.portfolioAccount.update({
      where: { id: account.id },
      data: {
        daysPastDue: 45,
        missedInstallments: 3,
        termsAmount: 2500,
        outstandingPrincipal: 6000,
        customerSegment: "seg-a",
        lastPaymentDate: new Date("2026-06-01T00:00:00Z"),
        lastPaymentAmount: 1200
      }
    });
    const sms = new EmulatedSmsClient();

    await makeEngine(sms).tick();

    const sent = sms.messages.find((m) => m.to === account.phone);
    assert.ok(sent, "the account was messaged");
    const [dpd, missed, installment, principal, segment, lastPayment] = (sent.body ?? "").split(
      "|"
    );
    assert.deepEqual([dpd, missed, segment], ["45", "3", "seg-a"]);
    // Money is formatted for the workspace's locale: check the digits, not the separators.
    assert.match(installment, /2\D?500/);
    assert.match(principal, /6\D?000/);
    assert.match(lastPayment, /1\D?200/);
  });

  it("a pre-recorded campaign dispatches with its template's voice", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });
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
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { agentTemplateId: template.id }
    });
    const voice = new EmulatedOutboundCallClient();

    await makeEngine(new EmulatedSmsClient(), { voice }).tick();

    const calls = voice.calls.filter((c) => c.to.includes(tag));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].appRef, "app-prerecorded");
    assert.equal(calls[0].metadata?.voice, "google/v-clara");
  });

  it("does not double-dispatch on a re-tick — at-most-once per (campaign, account)", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });
    const sms = new EmulatedSmsClient();
    const engine = makeEngine(sms);

    await engine.tick();
    const second = await engine.tick();

    assert.equal(mine(sms).length, 1, "still exactly one dispatch after a second tick");
    const cr = second.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(cr?.dispatched, 0, "second tick dispatches nothing");
    assert.ok(
      cr?.decisions.some((d) => d.decision === "daily_cap"),
      "account skipped by the daily cap"
    );
  });

  it("a SYSTEM_ERROR dispatch failure does not consume the attempt — it is retried", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });

    // Tick 1: an unclassified/crashed provider failure defaults to SYSTEM_ERROR.
    const failing = new EmulatedSmsClient({ fail: true });
    const first = await makeEngine(failing).tick();
    const cr1 = first.campaigns.find((c) => c.campaignId === campaignId);
    assert.ok(cr1?.decisions.some((d) => d.decision === "dispatch_failed"));
    assert.equal(mine(failing).length, 0, "nothing actually sent");

    const stateAfterFailure = await prisma.campaignAccountState.findFirst({
      where: { campaignId }
    });
    assert.equal(stateAfterFailure, null, "SYSTEM_ERROR never reserves an attempt at all");

    // Tick 2: a healthy provider — the account is still eligible (SYSTEM_ERROR never
    // erodes the budget), so the retry actually dispatches.
    const healthy = new EmulatedSmsClient();
    const second = await makeEngine(healthy).tick();
    assert.equal(mine(healthy).length, 1, "SYSTEM_ERROR does not block a later retry");
    const cr2 = second.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(cr2?.dispatched, 1);
  });

  it("a DELIVERY_REJECTED dispatch failure consumes the attempt and is not retried", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });

    const rejecting = new EmulatedSmsClient({ fail: "DELIVERY_REJECTED" });
    const first = await makeEngine(rejecting).tick();
    const cr1 = first.campaigns.find((c) => c.campaignId === campaignId);
    assert.ok(cr1?.decisions.some((d) => d.decision === "dispatch_failed"));
    assert.equal(mine(rejecting).length, 0, "nothing actually sent");

    const state = await prisma.campaignAccountState.findFirst({ where: { campaignId } });
    assert.equal(state?.attemptCount, 1, "DELIVERY_REJECTED still consumes the attempt budget");

    // Tick 2: a healthy provider — the consumed attempt must NOT be retried this day.
    const healthy = new EmulatedSmsClient();
    await makeEngine(healthy).tick();
    assert.equal(mine(healthy).length, 0, "no retry of the consumed attempt (at-most-once)");
  });

  // ——— Consecutive-SYSTEM_ERROR circuit breaker ———

  it("sustained SYSTEM_ERROR trips the breaker and auto-pauses the campaign", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 5 });
    const failing = new EmulatedSmsClient({ fail: true });

    const report = await makeEngine(failing, {
      consecutiveSystemErrorPauseThreshold: 3
    }).tick();

    const cr = report.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(cr?.decisions.length, 3, "stops dispatching this campaign once the breaker trips");
    assert.ok(cr?.decisions.every((d) => d.decision === "dispatch_failed"));

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    assert.equal(campaign?.status, "PAUSED");
    assert.equal(campaign?.pauseReason, "AUTO_ERROR_THRESHOLD");

    const autopaused = report.events?.find((e) => e.kind === "campaign.autopaused");
    assert.ok(autopaused, "a campaign.autopaused event is recorded");
    assert.equal((autopaused as { consecutiveCount: number }).consecutiveCount, 3);
  });

  it("a success or DELIVERY_REJECTED resets the consecutive-SYSTEM_ERROR counter", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 5 });
    let call = 0;
    const sent: string[] = [];
    // Fails twice (SYSTEM_ERROR), succeeds once (resets the counter), fails twice more —
    // never 3 consecutive SYSTEM_ERROR failures, so the threshold-3 breaker must not trip.
    const sequenced: SmsClient = {
      async sendMessage(input) {
        call += 1;
        if (call === 3) {
          sent.push(input.to);
          return { sid: `sim-sms-seq-${call}` };
        }
        throw new DispatchError("SYSTEM_ERROR", "emulated transient failure");
      }
    };

    const report = await makeEngine(sequenced, {
      consecutiveSystemErrorPauseThreshold: 3
    }).tick();

    const cr = report.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(cr?.dispatched, 1, "the one successful call went through");
    assert.equal(sent.length, 1);

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    assert.equal(campaign?.status, "ACTIVE", "the breaker never tripped");
    assert.equal(campaign?.pauseReason, null);

    const autopaused = report.events?.find((e) => e.kind === "campaign.autopaused");
    assert.equal(autopaused, undefined);
  });

  it("an auto-paused campaign stays paused on the next tick (no auto-resume)", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 5 });
    const failing = new EmulatedSmsClient({ fail: true });
    await makeEngine(failing, { consecutiveSystemErrorPauseThreshold: 3 }).tick();

    const pausedCampaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    assert.equal(pausedCampaign?.status, "PAUSED");

    // A later tick, even with a healthy provider, must not touch a PAUSED campaign —
    // it's excluded from listActiveCampaigns, so nothing auto-resumes it.
    const healthy = new EmulatedSmsClient();
    const second = await makeEngine(healthy, { consecutiveSystemErrorPauseThreshold: 3 }).tick();
    assert.equal(mine(healthy).length, 0, "no dispatch to a paused campaign");
    assert.ok(!second.campaigns.some((c) => c.campaignId === campaignId));

    const stillPaused = await prisma.campaign.findUnique({ where: { id: campaignId } });
    assert.equal(stillPaused?.status, "PAUSED");
    assert.equal(stillPaused?.pauseReason, "AUTO_ERROR_THRESHOLD");
  });

  // ——— Flight recorder + scorecard (engine-events / engine-scorecard) ———

  it("a healthy multi-tick run yields a green scorecard from the recorded stream", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 2 });
    const sms = new EmulatedSmsClient();
    const engine = makeEngine(sms);

    const first = await engine.tick();
    const second = await engine.tick();
    const events = [...(first.events ?? []), ...(second.events ?? [])];
    assert.ok(events.length > 0, "the tick reports carry recorded events");

    const card = evaluate(events, judgeParams());
    assert.equal(card.verdict, "pass");
    assert.equal(card.gaps.length, 0);
    assert.equal(card.totals.ticks, 2);
    const breakdown = card.campaigns.find((c) => c.campaignId === campaignId);
    assert.equal(breakdown?.dispatched, 2);
    assert.deepEqual(breakdown?.violations, {});

    // Same stream, same parameters → deeply equal scorecards (judge determinism).
    assert.deepEqual(evaluate(events, judgeParams()), card);
  });

  it("scripted provider failures above the error threshold turn PERF-3 red", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 2 });
    const failing = new EmulatedSmsClient({ fail: true });

    const report = await makeEngine(failing).tick();
    const card = evaluate(report.events ?? [], judgeParams());

    assert.equal(card.verdict, "fail");
    const perf3 = card.invariants.find((i) => i.id === "PERF-3");
    assert.equal(perf3?.verdict, "fail");
    assert.equal(card.campaigns.find((c) => c.campaignId === campaignId)?.failed, 2);
  });

  it("a starved account is flagged by LIVE-1 (and PERF-4 stays quiet under perTickMax)", async () => {
    // perTickMax 0 legitimately starves every eligible account each tick: the funnel
    // admits them, the deployment cap blocks them. Three such ticks exceed a
    // livenessTicks of 2. PERF-4 must NOT fire — the limiter was the per-tick cap,
    // not an unspent channel bucket (tick.completed says perTickMaxReached).
    await seedCampaign({ maxPerDay: 1, accounts: 1 });
    const sms = new EmulatedSmsClient();
    const engine = makeEngine(sms, { perTickMax: 0 });

    const events: EngineEvent[] = [];
    for (let i = 0; i < 3; i++) events.push(...((await engine.tick()).events ?? []));

    assert.equal(mine(sms).length, 0, "nothing dispatched under a zero per-tick cap");
    assert.equal(invariant(events, "LIVE-1", { livenessTicks: 2 })?.verdict, "fail");
    assert.equal(invariant(events, "PERF-4")?.verdict, "pass");
  });

  it("the runner flushes tick events to the sink", async () => {
    await seedCampaign({ maxPerDay: 1, accounts: 1 });
    const sms = new EmulatedSmsClient();
    const sink = new InMemoryEngineEventSink();
    const runner = createEngineRunner({
      prisma,
      tick: makeEngine(sms).tick,
      tickSeconds: 60,
      log: () => undefined,
      eventSink: sink
    });

    await runner.runOnce();
    // Hand back the engine lease; a runner left holding it would block the next test's.
    await runner.stop();

    assert.ok(sink.events.length > 0, "sink received the tick's events");
    assert.ok(sink.events.some((e) => e.kind === "tick.completed"));
  });

  it("a failing sink never affects dispatch or gestiones (best-effort telemetry)", async () => {
    const { campaignId } = await seedCampaign({ maxPerDay: 1, accounts: 1 });
    const sms = new EmulatedSmsClient();
    const runner = createEngineRunner({
      prisma,
      tick: makeEngine(sms).tick,
      tickSeconds: 60,
      log: () => undefined,
      eventSink: new InMemoryEngineEventSink({ fail: true })
    });

    await runner.runOnce();
    await runner.stop();

    assert.equal(mine(sms).length, 1, "dispatch went out despite the sink failure");
    const logs = await prisma.accountContactLog.findMany({ where: { campaignId } });
    assert.equal(logs.length, 1, "gestión recorded despite the sink failure");
  });

  it("meters dispatches, stops at credits_exhausted, and skips the campaign once drained", async () => {
    // Plan: SMS at 0.008 (8,000 micro). Grant 20,000 micro → covers exactly 2 SMS.
    const billing = billingConfigSchema.parse({
      enabled: true,
      voiceDebitEstimateSeconds: 60,
      plans: [
        {
          key: "starter",
          name: { en: "Starter", es: "Inicial" },
          monthlyPrice: 9,
          monthlyAllowance: 9,
          stripePriceId: "price_test",
          rates: {
            sms: { perMessage: 0.008 },
            email: { perMessage: 0.0004 },
            whatsappMessage: { perMessage: 0.01 },
            voicePrerecorded: { perMinute: 0.28, increments: "15/15" },
            voiceAi: { perMinute: 0.4, increments: "15/15" },
            whatsappVoicePrerecorded: { perMinute: 0.08, increments: "15/15" },
            whatsappVoiceAi: { perMinute: 0.8, increments: "15/15" }
          }
        }
      ]
    });
    const account = await prisma.billingAccount.create({
      data: { createdFromUserRef: ws, stripeCustomerId: `cus_${tag}` }
    });
    await prisma.workspaceBilling.create({
      data: { workspaceRef: ws, billingAccountId: account.id, planKey: "starter" }
    });
    await prisma.ledgerEntry.create({
      data: { workspaceRef: ws, kind: "GRANT", amountMicro: 20_000n, at: NOW }
    });

    const { campaignId } = await seedCampaign({ maxPerDay: 5, accounts: 4 });
    const sms = new EmulatedSmsClient();
    const engine = makeEngine(sms, { billing });

    // Tick 1: 2 dispatches fit the balance; the rest decide credits_exhausted.
    const report = await engine.tick();
    const cr = report.campaigns.find((r) => r.campaignId === campaignId)!;
    assert.equal(cr.dispatched, 2);
    const exhausted = cr.decisions.filter((d) => d.decision === "credits_exhausted");
    assert.equal(exhausted.length, 2);

    // Priced at write time, debited in the same transaction as the gestión.
    const usage = await prisma.usageRecord.findMany({ where: { workspaceRef: ws } });
    assert.equal(usage.length, 2);
    assert.ok(usage.every((u) => u.meter === "SMS" && u.amountMicro === 8_000n));
    const entries = await prisma.ledgerEntry.findMany({ where: { workspaceRef: ws } });
    const balance = entries.reduce((sum, e) => sum + e.amountMicro, 0n);
    assert.equal(balance, 4_000n); // 20,000 − 2 × 8,000

    // Tick 2: remaining 4,000 micro cannot cover one SMS → whole campaign skips.
    const report2 = await engine.tick();
    const cr2 = report2.campaigns.find((r) => r.campaignId === campaignId)!;
    assert.equal(cr2.dispatched, 0);
    assert.equal(cr2.skipReason, undefined); // balance is 4,000 (> 0) so the gate opens…
    assert.equal(
      cr2.decisions.filter((d) => d.decision === "credits_exhausted").length,
      cr2.decisions.filter((d) => d.decision !== "dispatched").length
    );

    // Drain to zero and verify the tick-start campaign skip.
    await prisma.ledgerEntry.create({
      data: { workspaceRef: ws, kind: "VOID", amountMicro: -4_000n, at: NOW }
    });
    const report3 = await engine.tick();
    const cr3 = report3.campaigns.find((r) => r.campaignId === campaignId)!;
    assert.equal(cr3.skipReason, "credits_exhausted");
    assert.equal(cr3.dispatched, 0);

    // billing.enabled=false bypasses gating AND metering (rollback switch).
    const disabled = { ...billing!, enabled: false };
    const engineOff = makeEngine(sms, { billing: disabled });
    const report4 = await engineOff.tick();
    const cr4 = report4.campaigns.find((r) => r.campaignId === campaignId)!;
    assert.ok(cr4.dispatched > 0);
    assert.equal(await prisma.usageRecord.count({ where: { workspaceRef: ws } }), 2);

    await prisma.campaign.update({ where: { id: campaignId }, data: { status: "PAUSED" } });
  });

  it("the pruner deletes expired events and keeps recent ones", async () => {
    const oldId = `test-prune-old-${tag}`;
    const newId = `test-prune-new-${tag}`;
    await prisma.engineEvent.createMany({
      data: [
        {
          id: oldId,
          kind: "TICK_STARTED",
          at: new Date(Date.now() - 40 * 86_400_000),
          payload: {}
        },
        { id: newId, kind: "TICK_STARTED", at: new Date(), payload: {} }
      ]
    });

    const pruned = await createEventPruner(prisma, 30)();

    assert.ok(pruned >= 1, "at least the expired row was pruned");
    assert.equal(await prisma.engineEvent.findUnique({ where: { id: oldId } }), null);
    assert.ok(await prisma.engineEvent.findUnique({ where: { id: newId } }));
    await prisma.engineEvent.delete({ where: { id: newId } });
  });

  describe("portfolios.sync and who is dispatched", () => {
    const DAY = 86_400_000;
    const sync = createPortfolioSync(prisma, ws);
    let line = 0;
    const entry = (externalId: string, fields: Record<string, unknown> = {}) => ({
      externalId,
      status: "IN_PORTFOLIO",
      fullName: `Cuenta ${externalId}`,
      outstandingBalance: 8500,
      outstandingPrincipal: 6000,
      phone: `+1809555${String(1000 + (line++ % 9000))}`,
      ...fields
    });
    const out = (externalId: string, status: string) => ({ externalId, status });

    /** A campaign over the portfolios, open every day and hour, with room for many attempts. */
    async function seedSyncCampaign(portfolioIds: string[], maxAttemptsPerAccount = 100) {
      await prisma.campaign.updateMany({
        where: { workspaceRef: ws, status: "ACTIVE" },
        data: { status: "COMPLETED" }
      });
      const tmpl = await prisma.agentTemplate.create({
        data: {
          workspaceRef: ws,
          name: "SMS agent",
          type: "SMS",
          smsConfig: { create: { messageBody: "Hola {{firstName}}" } }
        }
      });
      const camp = await prisma.campaign.create({
        data: {
          workspaceRef: ws,
          name: "Sync campaign",
          agentTemplateId: tmpl.id,
          status: "ACTIVE",
          startDate: new Date("2026-01-01T00:00:00Z"),
          endDate: new Date("2030-12-31T00:00:00Z"),
          startTime: "00:00",
          endTime: "23:59",
          daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
          maxAttemptsPerAccount,
          maxAttemptsPerDay: 100,
          portfolios: { create: portfolioIds.map((portfolioId) => ({ portfolioId })) }
        }
      });
      return camp.id;
    }

    const makePortfolio = async (clientId: string) =>
      (await prisma.portfolio.create({ data: { workspaceRef: ws, name: clientId, clientId } })).id;

    /** One tick at `at`: the accounts it dispatched to and every decision, by account. */
    async function tickAt(campaignId: string, at = new Date()) {
      const report = await makeEngine(new EmulatedSmsClient(), { now: at }).tick();
      const decisions = report.campaigns.find((c) => c.campaignId === campaignId)?.decisions ?? [];
      return {
        dispatched: decisions
          .filter((d) => d.decision === "dispatched")
          .map((d) => d.portfolioAccountId)
          .sort(),
        decision: (id: string) => decisions.find((d) => d.portfolioAccountId === id)?.decision
      };
    }

    const account = (portfolioId: string, externalId: string) =>
      prisma.portfolioAccount.findFirstOrThrow({ where: { portfolioId, externalId } });

    it("after each kind of entry, a tick dispatches to exactly the accounts in the portfolio not held", async () => {
      const portfolioId = await makePortfolio(`cli-table-${tag}`);
      const campaignId = await seedSyncCampaign([portfolioId]);
      const expectTick = async () => {
        const active = await prisma.portfolioAccount.findMany({
          where: { portfolioId, archivedAt: null, syncRejectedAt: null },
          select: { id: true }
        });
        const { dispatched } = await tickAt(campaignId);
        assert.deepEqual(dispatched, active.map((a) => a.id).sort());
        return dispatched.length;
      };

      // Created.
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: ["A", "B", "C", "D", "E"].map((id) => entry(id))
      });
      assert.equal(await expectTick(), 5);

      // Updated, left with each status, and a rejected entry that holds E.
      await sync({
        portfolioId,
        missingAccounts: "REMOVE",
        accounts: [
          entry("A", { outstandingBalance: 100 }),
          out("B", "PAID_OFF"),
          out("C", "WRITTEN_OFF"),
          out("D", "OTHER"),
          entry("E", { outstandingBalance: -1 })
        ]
      });
      const e = await account(portfolioId, "E");
      assert.equal((await tickAt(campaignId)).decision(e.id), "sync_rejected");
      assert.equal(await expectTick(), 1);

      // Returned, corrected, unchanged, not found, and E accepted again.
      await sync({
        portfolioId,
        missingAccounts: "KEEP",
        accounts: [
          entry("B"),
          out("C", "OTHER"),
          out("D", "OTHER"),
          out("F", "PAID_OFF"),
          entry("E")
        ]
      });
      assert.equal(await expectTick(), 3);

      // Left as UNKNOWN, then corrected.
      await sync({ portfolioId, missingAccounts: "REMOVE", accounts: [entry("A")] });
      assert.equal(await expectTick(), 1);
      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [out("B", "CAUGHT_UP")] });
      assert.equal(await expectTick(), 1);
    });

    it("a return after a paid exit 30 days ago is a new stay: contacted again, history kept", async () => {
      const portfolioId = await makePortfolio(`cli-stay-${tag}`);
      const campaignId = await seedSyncCampaign([portfolioId], 1);
      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("X")] });
      const x = await account(portfolioId, "X");
      assert.deepEqual((await tickAt(campaignId)).dispatched, [x.id]);
      assert.equal((await tickAt(campaignId)).decision(x.id), "lifetime_cap");
      await prisma.portfolioAccount.update({
        where: { id: x.id },
        data: { intentStatus: "INTENT_MET" }
      });

      await sync({ portfolioId, missingAccounts: "KEEP", accounts: [out("X", "PAID_OFF")] });
      await prisma.accountExit.updateMany({
        where: { portfolioId },
        data: { exitedAt: new Date(Date.now() - 30 * DAY) }
      });
      const back = await sync({ portfolioId, missingAccounts: "KEEP", accounts: [entry("X")] });
      assert.equal(back.accounts.returned, 1);

      assert.deepEqual((await tickAt(campaignId)).dispatched, [x.id]);
      assert.equal(
        await prisma.accountContactLog.count({ where: { portfolioAccountId: x.id } }),
        2
      );
    });

    describe("a promise follows its loan to the next portfolio of the same client", () => {
      /** Portfolio A holds loan L1 with a promise due in 5 days; B is the next portfolio. */
      async function setup(name: string, sameClient = true) {
        const clientId = `cli-${name}-${tag}`;
        const a = await makePortfolio(clientId);
        const b = await makePortfolio(sameClient ? clientId : `${clientId}-other`);
        const campaignId = await seedSyncCampaign([a, b]);
        await sync({
          portfolioId: a,
          missingAccounts: "KEEP",
          accounts: [entry("L0"), entry("L1")]
        });
        const fromAccount = await account(a, "L1");
        const log = await prisma.accountContactLog.create({
          data: { portfolioAccountId: fromAccount.id, agentType: "SMS", contactedAt: new Date() }
        });
        const dueDate = new Date(Date.now() + 5 * DAY);
        const promise = await prisma.paymentPromise.create({
          data: { contactLogId: log.id, portfolioAccountId: fromAccount.id, dueDate }
        });
        return {
          campaignId,
          promise,
          dueDate,
          fromAccount,
          removeFromA: () =>
            sync({ portfolioId: a, missingAccounts: "REMOVE", accounts: [entry("L0")] }),
          addToB: () => sync({ portfolioId: b, missingAccounts: "KEEP", accounts: [entry("L1")] }),
          b
        };
      }

      async function expectFollowed(s: Awaited<ReturnType<typeof setup>>) {
        const to = await account(s.b, "L1");
        const promise = await prisma.paymentPromise.findUniqueOrThrow({
          where: { id: s.promise.id }
        });
        assert.deepEqual(
          [promise.status, promise.portfolioAccountId, promise.expiredByExitId],
          ["PENDING", to.id, null]
        );
        const left = await prisma.paymentPromise.count({
          where: { portfolioAccountId: s.fromAccount.id, status: "PENDING" }
        });
        assert.equal(left, 0);
        assert.equal((await tickAt(s.campaignId)).decision(to.id), "account_suppressed");
        const after = await tickAt(s.campaignId, new Date(s.dueDate.getTime() + 2 * DAY));
        assert.ok(after.dispatched.includes(to.id));
      }

      it("when B adds the loan before A's REMOVE leaves it out", async () => {
        const s = await setup("b-first");
        await s.addToB();
        await s.removeFromA();
        await expectFollowed(s);
      });

      it("when A's REMOVE comes first and B adds the loan the next day", async () => {
        const s = await setup("a-first");
        await s.removeFromA();
        await s.addToB();
        await expectFollowed(s);
      });

      it("when both calls run at the same time", async () => {
        const s = await setup("together");
        await Promise.all([s.removeFromA(), s.addToB()]);
        await expectFollowed(s);
      });

      for (const order of ["b-first", "a-first"] as const) {
        it(`when B's account returns after leaving as PAID_OFF 30 days earlier (${order})`, async () => {
          const s = await setup(`return-${order}`);
          await s.addToB();
          await sync({
            portfolioId: s.b,
            missingAccounts: "KEEP",
            accounts: [out("L1", "PAID_OFF")]
          });
          await prisma.accountExit.updateMany({
            where: { portfolioId: s.b },
            data: { exitedAt: new Date(Date.now() - 30 * DAY) }
          });
          if (order === "b-first") {
            await s.addToB();
            await s.removeFromA();
          } else {
            await s.removeFromA();
            await s.addToB();
          }
          await expectFollowed(s);
        });
      }

      it("but not between portfolios of different clients", async () => {
        const s = await setup("other-client", false);
        await s.addToB();
        await s.removeFromA();
        const promise = await prisma.paymentPromise.findUniqueOrThrow({
          where: { id: s.promise.id }
        });
        assert.deepEqual(
          [promise.status, promise.portfolioAccountId],
          ["EXPIRED", s.fromAccount.id]
        );
        const to = await account(s.b, "L1");
        assert.ok((await tickAt(s.campaignId)).dispatched.includes(to.id));
      });
    });
  });
});
