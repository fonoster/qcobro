import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { applyWSSHandler } from "@trpc/server/adapters/ws";
import { createIdentityClient } from "@fonoster/identity-client";
import { getLogger } from "@fonoster/logger";
import { appRouter } from "./trpc/index.js";
import { callRecords, createContext, createWSContext, resolveAuth } from "./trpc/context.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { createContactLogHandler } from "./rest/contactLogs.js";
import { createVoiceEventsHandler } from "./rest/voiceEvents.js";
import { createGestionRecordingHandler } from "./rest/gestionRecording.js";
import { createSmsEventsHandler } from "./rest/smsEvents.js";
import { createSettleVoiceUsage } from "./functions/billing/settleVoiceUsage.js";
import { createRecordPrerecordedOutcome } from "./functions/voice/recordPrerecordedOutcome.js";
import { createRecordVoiceAiCallStatus } from "./functions/voice/recordVoiceAiCallStatus.js";
import {
  createDecideVoiceOutcome,
  createPrismaVoiceDecisionClient
} from "./functions/voice/decideVoiceOutcome.js";
import { createRecordOutcome } from "./functions/campaigns/recordOutcome.js";
import { createVoiceAutopilot } from "./services/voiceAutopilot.js";
import { createStripeWebhookHandler } from "./rest/stripeWebhook.js";
import {
  createStripeGateway,
  createStripeSdk,
  validateStripePrices
} from "./services/stripeGateway.js";
import { createEmailWebhookHandler } from "./rest/emailWebhook.js";
import { createWhatsAppWebhookHandlers } from "./rest/whatsAppWebhook.js";
import { createOpsMetricsHandler } from "./rest/opsMetrics.js";
import { createReadOpsSnapshot } from "./functions/ops/readOpsSnapshot.js";
import { createFonosterCallsStatus } from "./services/fonosterCallsStatus.js";
import { createEngineEventsHandler } from "./rest/engineEvents.js";
import { resolveWhatsAppClient } from "./services/resolveWhatsAppClient.js";
import { createInsightGenerator } from "./services/insightGenerator.js";
import { startVoiceServer } from "./voice/voiceServer.js";
import { startEngine } from "./engine/start.js";
import { startVoiceCompletionSweep } from "./functions/voice/startVoiceCompletionSweep.js";
import {
  createPrismaEngineEventSink,
  createProviderEventRecorder,
  type ProviderEventPrisma
} from "./engine/eventSink.js";

const logger = getLogger({ service: "server", filePath: import.meta.url });

const app = express();
const port = config.apiserver.port;

// Flight recorder (engine-events capability): inbound provider signals are recorded
// alongside the engine's own tick events, best-effort, one recorder per source.
const engineEventSink = createPrismaEngineEventSink(prisma);
const providerEvents = (source: Parameters<typeof createProviderEventRecorder>[2]) =>
  createProviderEventRecorder(prisma as unknown as ProviderEventPrisma, engineEventSink, source);

app.use(cors());
// Fonoster workspace webhooks: QCobro's source of voice call results (call.ended,
// call.failed, call_record.sealed). Registered before the JSON parser so the receiver gets the
// raw bytes its signature is computed over. Without fonoster.webhookSecret it answers 503.
const fonosterWebhookSecret = config.fonoster?.webhookSecret ?? null;
if (config.fonoster && !fonosterWebhookSecret) {
  logger.warn("fonoster.webhookSecret is not set; voice call results will not be received");
}
app.post(
  "/api/voice/events",
  express.raw({ type: () => true, limit: "1mb" }),
  createVoiceEventsHandler(prisma as never, {
    webhookSecret: fonosterWebhookSecret,
    callRecords: callRecords ?? {
      getRecord: () => Promise.reject(new Error("Fonoster is not configured"))
    },
    generator: createInsightGenerator(config.ai),
    generation: config.ai?.generation ?? "onDemand",
    recordEvent: providerEvents("voice-events"),
    // Billing settlement: replace the dispatch-time voice estimate with the
    // increment-billed amount for the answered duration (idempotent per ref).
    settleUsage: config.billing?.enabled ? createSettleVoiceUsage(prisma as never) : null,
    recordVoiceAiCallStatus: createRecordVoiceAiCallStatus(prisma as never),
    recordPrerecordedOutcome: createRecordPrerecordedOutcome(prisma as never),
    // Payment-promise capture: the Voz IA autopilot decision, run once over the call
    // record's transcript. Falls back to a deterministic mock when `ai` is absent/disabled,
    // same as EMAIL/WhatsApp.
    decideOutcome: createDecideVoiceOutcome({
      client: createPrismaVoiceDecisionClient(prisma),
      autopilot: createVoiceAutopilot(config.ai),
      recordOutcome: createRecordOutcome(prisma as never),
      now: () => new Date()
    })
  })
);

// tRPC gets its own, larger JSON parser: a portfolio sync is a full snapshot of the portfolio and
// is far over the 100 KB default. body-parser skips a request already parsed, so the global
// parser below (100 KB, rawBody for signature checks) still governs every /api route.
app.use("/trpc", express.json({ limit: "10mb" }));

app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as typeof req & { rawBody: string }).rawBody = buf.toString("utf8");
    }
  })
);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// External contact-log ingress (e.g. Fonoster voice callbacks). Workspace-scoped
// HTTP Basic auth, gated by config; shares hot-path updates with the tRPC path.
app.post(
  "/api/contact-logs",
  createContactLogHandler(prisma, config, providerEvents("contact-logs"))
);

// A gestión's call recording (the redacted copy), streamed from Fonoster to the console.
// Bearer token + x-workspace, like tRPC; the call ref comes only from the workspace's gestión.
if (callRecords) {
  app.get(
    "/api/gestiones/:id/recording",
    createGestionRecordingHandler({
      authenticate: async (token, workspace) => (await resolveAuth(token, workspace)).workspace,
      prisma: prisma as never,
      callRecords
    })
  );
}

// Twilio SMS status callback (sms-events-hook capability): delivery status returns as a
// gestión update. Signature-verified against X-Twilio-Signature. Registered only when both authToken and webhookBaseUrl are
// configured — without a webhookBaseUrl, TwilioSmsClient never registers a statusCallback
// with Twilio in the first place, so there is nothing for this route to receive.
if (config.twilio?.webhookBaseUrl) {
  const twilioConfig = config.twilio;
  const callbackUrl = `${twilioConfig.webhookBaseUrl!.replace(/\/+$/, "")}/api/sms/events`;
  app.post(
    "/api/sms/events",
    express.urlencoded({ extended: false }),
    createSmsEventsHandler(prisma as never, {
      authToken: twilioConfig.authToken,
      callbackUrl,
      recordEvent: providerEvents("sms-events")
    })
  );
}

// The single Resend webhook, both directions. `email.received` is a customer reply: correlate
// by reply-to token and run the autopilot decision loop. Every other event is about one of our
// own sends: correlate by Resend message id and move the delivery axis, so EMAIL reaches
// `delivery: DELIVERED` without needing the customer to reply (email-events-hook). Rejects any
// request it cannot verify against the shared secret, including when none is configured.
app.post(
  "/api/email/inbound",
  createEmailWebhookHandler(prisma, {
    resend: config.resend,
    ai: config.ai,
    recordEvent: providerEvents("email-inbound")
  })
);

// Meta WhatsApp Business API webhook: GET for the verify-token handshake (subscribe
// flow), POST for signed event delivery (customer messages, delivery receipts, opt-outs).
const whatsapp = createWhatsAppWebhookHandlers(prisma, {
  appSecret: config.whatsapp?.appSecret,
  ai: config.ai,
  maxRepliesDefault: config.whatsapp?.maxRepliesDefault ?? 3,
  resolveWhatsApp: (workspaceRef, phoneNumberId) =>
    resolveWhatsAppClient(prisma as never, workspaceRef, config.whatsapp, phoneNumberId),
  recordEvent: providerEvents("meta-whatsapp")
});
app.get("/api/whatsapp/webhook", (req, res) => void whatsapp.verify(req, res));
app.post("/api/whatsapp/webhook", (req, res) => void whatsapp.events(req, res));

// Stripe webhook (billing-accounts capability): checkout provisioning, cycle
// turnover on invoice.paid, dunning on payment failure. Signature-verified
// against the raw body; registered only when billing + Stripe are configured.
const stripeGateway = createStripeGateway(config.billing);
const stripeSdk = createStripeSdk(config.billing);
if (config.billing?.enabled && stripeGateway && stripeSdk) {
  const billing = config.billing;
  app.post(
    "/api/stripe/webhook",
    createStripeWebhookHandler(prisma as never, stripeSdk, stripeGateway, billing)
  );
  // Startup drift check: catalog monthlyPrice vs the live Stripe price amounts.
  void validateStripePrices(stripeGateway, billing);
}

// Read-only flight-recorder export (engine-events capability): workspace-scoped
// event stream + engine parameters, consumed by the `engine-eval` CLI (@qcobro/common).
// Auth is a workspace API key (accessKeyId:accessKeySecret) as HTTP Basic, validated
// against the same Identity exchange the SDK's API-key login uses.
app.get(
  "/api/engine/events",
  createEngineEventsHandler(prisma, config, createIdentityClient(config.identity.endpoint))
);

// Deployment-wide operations snapshot for the operator's menu bar widget (ops-metrics
// capability). Registered only when enabled; guarded by its own bearer token.
if (config.ops.enabled && config.ops.secret) {
  app.get(
    "/api/ops/metrics",
    createOpsMetricsHandler(
      config.ops.secret,
      createReadOpsSnapshot(prisma, {
        callsStatus: createFonosterCallsStatus(config.fonoster),
        engine: config.engine,
        billing: config.billing
      })
    )
  );
}

// Internal API. A future change can mount a public REST/OpenAPI router on a
// separate path (e.g. /api) alongside this one.
app.use(
  "/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
    // Errors thrown by procedures are otherwise never logged: the adapter converts
    // them straight to a JSON response (client sees a 500 with no server-side trace).
    // Some procedures (e.g. outreach.dispatch) sanitize provider errors before they
    // reach the client and chain the real one as `.cause` — walk it so the raw
    // provider reason (auth, balance, rate limits) still lands in the server log.
    onError: ({ path, error }) => {
      const chain = [error.message];
      let cause: unknown = error.cause;
      while (cause instanceof Error) {
        chain.push(cause.message);
        cause = cause.cause;
      }
      logger.error(`trpc error on ${path ?? "<unknown>"} [${error.code}]: ${chain.join(" ← ")}`);
    }
  })
);

const httpServer = app.listen(port, () => {
  logger.verbose(`Server running on port ${port}`);
});

// Realtime-streaming capability: WebSocket transport for tRPC subscriptions, mounted on the
// same HTTP server at a distinct path so it never competes with the `/trpc` HTTP batch mount.
// Scoped to the Gestiones list / Gestión detail's `campaigns.contactLog.onChange` subscription
// today; reusable by later screens on the same transport.
const wss = new WebSocketServer({ server: httpServer, path: "/trpc-ws" });
applyWSSHandler({
  wss,
  router: appRouter,
  createContext: createWSContext,
  // Detect dead connections (e.g. a laptop that slept) so their subscriptions clean up
  // instead of leaking until the process notices the socket is gone.
  keepAlive: { enabled: true, pingMs: 30_000, pongWaitMs: 5_000 }
});
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => wss.close());
}

// Voice server for pre-recorded agents (own port, sessions on /voice/session through Envoy). On call completion
// the co-located server reports the answered duration IN-PROCESS (no HTTP callback):
// record DELIVERED + duration on the gestión, then settle usage to the answered
// duration (idempotent per call ref). Both are best-effort and never break the call.
// Call-status tracking (the recovery path for a call this handler never reaches at all)
// is started at the dispatch sites instead (engine.ts, outreach.ts) — not here — since
// coverage must not depend on the call ever reaching this handler. See
// voice-call-status-tracking.
const recordPrerecordedOutcome = createRecordPrerecordedOutcome(prisma as never);
const settlePrerecordedUsage = config.billing?.enabled
  ? createSettleVoiceUsage(prisma as never)
  : null;
void startVoiceServer({
  onCompleted: (completion) => {
    void recordPrerecordedOutcome(completion).catch((err: unknown) =>
      logger.error(
        `[voice] pre-recorded outcome record failed: ${err instanceof Error ? err.message : err}`
      )
    );
    if (settlePrerecordedUsage) {
      void settlePrerecordedUsage({
        providerRef: completion.providerRef,
        answeredSeconds: completion.answeredSeconds,
        at: completion.at
      }).catch((err: unknown) =>
        logger.error(
          `[billing] pre-recorded settlement failed: ${err instanceof Error ? err.message : err}`
        )
      );
    }
  }
}).catch((err: unknown) =>
  logger.error(
    `[voice] pre-recorded voice server failed to start: ${err instanceof Error ? err.message : err}`
  )
);

// Campaigns engine — the autonomous tick that originates outreach (only when
// engine.enabled; off in dev). Stopped gracefully so an in-flight tick can settle.
const engineRunner = startEngine();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    void engineRunner?.stop().finally(() => process.exit(0));
  });
}

// Voice completion sweep — its own interval, independent of engine.enabled: manual/ad-hoc
// voice dispatch needs stuck-at-DISPATCHED gestiones finalized too, and coverage must not
// depend on the campaigns engine happening to be running. See startVoiceCompletionSweep.
const voiceCompletionSweepRunner = startVoiceCompletionSweep();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => void voiceCompletionSweepRunner?.stop());
}
