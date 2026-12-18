/**
 * Demo seed: provisions a complete "Créditos Demo" workspace for live demos.
 *
 * Creates (idempotently — safe to re-run):
 *   - user        Demo User <demo@qcobro.com>, console language Spanish (es)
 *   - workspace   "Créditos Demo"
 *   - portfolio   "Prueba de concepto"  (+ the inlined demo accounts below)
 *   - agents      Juan (Voz IA), Recordatorio SMS (SMS), Sofia (Voz pregrabada)
 *   - campaigns   Cobro Compulsivo, Recuperación Q2 2026, Pre-mora Q2 2026
 *
 * User + workspace go through the Fonoster Identity gRPC service (the same path the
 * app uses); everything else is written via the apiserver's own function factories
 * so the seed exercises the real create logic (incl. Fonoster Autopilot provisioning
 * for the Voz IA agent, best-effort).
 *
 * Run from the apiserver package so config + Prisma resolve as in `start:dev`:
 *   npm run db:seed --workspace=mods/apiserver
 *
 * Overridable inputs (env): SEED_AUTOPILOT_YAML, SEED_DEMO_PHONE.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { createIdentityClient } from "@fonoster/identity-client";
import type { InPortfolioEntry } from "@qcobro/common";
import { prisma } from "../src/db.js";
import { config } from "../src/config.js";
import { FonosterVoiceApplicationClient } from "../src/services/fonosterVoiceApplicationClient.js";
import { createCreatePortfolio } from "../src/functions/portfolios/createPortfolio.js";
import { createPortfolioSync } from "../src/functions/portfolios/sync.js";
import { createCreateAgentTemplate } from "../src/functions/agentTemplates/createAgentTemplate.js";
import { createCreateCampaign } from "../src/functions/campaigns/createCampaign.js";
import { createCreateContactLog } from "../src/functions/campaigns/createContactLog.js";
import { createIngestVoiceEvent } from "../src/functions/voice/ingestVoiceEvent.js";

// --- Inputs -----------------------------------------------------------------

const HERE = dirname(fileURLToPath(import.meta.url));
// Voz IA autopilot config (system prompt + voice + language), kept as a repo asset.
const YAML_PATH = process.env.SEED_AUTOPILOT_YAML ?? resolve(HERE, "assets/autopilot.yaml");
// For LIVE demos set SEED_DEMO_PHONE so every account routes to the operator. Otherwise
// each account gets a distinct fictional (555-01xx, non-routable) number so the console
// and engine sim show variety.
const FORCE_PHONE = process.env.SEED_DEMO_PHONE;
/** Phone for a 4-digit suffix (`+1 809 555 NNNN`), or the forced operator number.
 * Callers pass suffixes in the reserved-fictional 0100–0199 range so nothing is routable. */
const phoneFor = (suffix: number) => FORCE_PHONE ?? `+1809555${String(suffix).padStart(4, "0")}`;

const USER = { name: "Demo User", email: "demo@qcobro.com", password: "password123" };
const WORKSPACE_NAME = "Créditos Demo";
const PORTFOLIO = { name: "Prueba de concepto", clientId: "DEMO" };
const JUAN_FIRST_MESSAGE = "";

/**
 * Demo portfolio accounts (the example Créditos Demo client list, inlined). `phone`
 * is omitted on purpose — `main` assigns a distinct fictional number per account (or
 * SEED_DEMO_PHONE for every account when set, for live demos).
 */
const ACCOUNTS: Omit<InPortfolioEntry, "status" | "phone" | "outstandingPrincipal">[] = [
  {
    externalId: "LN001023",
    fullName: "Marino Del Monte",
    preferredLanguage: "es-DO",
    bestTimeToCall: "PM",
    customerSegment: "control",
    originalPrincipal: 15000,
    installmentAmount: 750,
    installmentFrequency: "weekly",
    totalInstallments: 24,
    outstandingBalance: 9500,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-03",
    lastPaymentAmount: 750,
    negotiationOptions:
      '[{"terms_amount":600,"terms_frequency":"weekly","terms_length":11},{"terms_amount":550,"terms_frequency":"weekly","terms_length":13}]'
  },
  {
    externalId: "LN001024",
    fullName: "María Altagracia Fernández",
    preferredLanguage: "es-DO",
    bestTimeToCall: "AM",
    customerSegment: "variant_A",
    originalPrincipal: 20000,
    installmentAmount: 800,
    installmentFrequency: "weekly",
    totalInstallments: 30,
    outstandingBalance: 13200,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-05",
    lastPaymentAmount: 800
  },
  {
    externalId: "LN001025",
    fullName: "Pedro Antonio Jiménez",
    preferredLanguage: "es-DO",
    bestTimeToCall: "PM",
    customerSegment: "variant_A",
    originalPrincipal: 10000,
    installmentAmount: 600,
    installmentFrequency: "weekly",
    totalInstallments: 20,
    outstandingBalance: 5500,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-04",
    lastPaymentAmount: 600
  },
  {
    externalId: "LN001026",
    fullName: "Rosa Elena Martínez",
    preferredLanguage: "es-DO",
    bestTimeToCall: "18:00-20:00",
    customerSegment: "control",
    originalPrincipal: 25000,
    installmentAmount: 800,
    installmentFrequency: "weekly",
    totalInstallments: 36,
    outstandingBalance: 17500,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-06",
    lastPaymentAmount: 800
  },
  {
    externalId: "LN001027",
    fullName: "Luis Miguel Santana",
    preferredLanguage: "es-DO",
    bestTimeToCall: "PM",
    customerSegment: "variant_B",
    originalPrincipal: 12000,
    installmentAmount: 600,
    installmentFrequency: "weekly",
    totalInstallments: 24,
    outstandingBalance: 7800,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-02",
    lastPaymentAmount: 600
  },
  {
    externalId: "LN001028",
    fullName: "Carmen Yolanda Reyes",
    preferredLanguage: "es-DO",
    bestTimeToCall: "AM",
    customerSegment: "control",
    originalPrincipal: 18000,
    installmentAmount: 900,
    installmentFrequency: "weekly",
    totalInstallments: 24,
    outstandingBalance: 11700,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-07",
    lastPaymentAmount: 900
  },
  {
    externalId: "LN001029",
    fullName: "José Manuel Tavárez",
    preferredLanguage: "es-DO",
    bestTimeToCall: "PM",
    customerSegment: "variant_A",
    originalPrincipal: 30000,
    installmentAmount: 900,
    installmentFrequency: "weekly",
    totalInstallments: 40,
    outstandingBalance: 22500,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-04",
    lastPaymentAmount: 900
  },
  {
    externalId: "LN001030",
    fullName: "Ana Lucía Espinal",
    preferredLanguage: "es-DO",
    bestTimeToCall: "AM",
    customerSegment: "variant_B",
    originalPrincipal: 8000,
    installmentAmount: 600,
    installmentFrequency: "weekly",
    totalInstallments: 16,
    outstandingBalance: 4200,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-03",
    lastPaymentAmount: 600
  },
  {
    externalId: "LN001031",
    fullName: "Francisco Javier Núñez",
    preferredLanguage: "es-DO",
    bestTimeToCall: "18:00-20:00",
    customerSegment: "control",
    originalPrincipal: 22000,
    installmentAmount: 850,
    installmentFrequency: "weekly",
    totalInstallments: 30,
    outstandingBalance: 15400,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-05",
    lastPaymentAmount: 850
  },
  {
    externalId: "LN001032",
    fullName: "Mercedes del Carmen Polanco",
    preferredLanguage: "es-DO",
    bestTimeToCall: "PM",
    customerSegment: "variant_A",
    originalPrincipal: 14000,
    installmentAmount: 700,
    installmentFrequency: "weekly",
    totalInstallments: 24,
    outstandingBalance: 8400,
    daysPastDue: 30,
    missedInstallments: 4,
    lastPaymentDate: "2026-04-06",
    lastPaymentAmount: 700
  }
];

// "Sofía" voice from qcobro.json's Fonoster voice pool (ElevenLabs, es, female).
const SOFIA_VOICE = "86V9x9hrQds83qf7zaGn";

const SMS_BODY =
  "Hola {{firstName}}, tiene un saldo pendiente de {{outstandingBalance}} {{currency}} con Créditos Demo. Llámenos al 829-354-7577 para ponerse al día.";

const SOFIA_SCRIPT =
  "Este es un mensaje para {{firstName}}. Su cuenta con Créditos Demo tiene un saldo pendiente de {{outstandingBalance}} pesos. Por favor, pase por nuestras oficinas cuanto antes para regularizar su pago. Gracias.";

// --- Helpers ----------------------------------------------------------------

const log = (msg: string) => console.log(`  ${msg}`);

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
function addMonths(base: Date, months: number): Date {
  const d = new Date(base);
  d.setMonth(d.getMonth() + months);
  return d;
}
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

/** Minimal demo account shape the gestiones seeding needs. */
type SeedAccount = {
  id: string;
  fullName: string;
  phone: string | null;
  outstandingBalance: number;
};

/** Render the {{firstName}}/{{outstandingBalance}}/{{currency}} placeholders for the demo. */
function renderTemplate(tpl: string, acc: SeedAccount): string {
  return tpl
    .replace(/{{\s*firstName\s*}}/g, acc.fullName.split(" ")[0])
    .replace(/{{\s*outstandingBalance\s*}}/g, acc.outstandingBalance.toLocaleString("es-DO"))
    .replace(/{{\s*currency\s*}}/g, "DOP");
}

/**
 * Voz IA conversation scenarios (mirrors scripts/seed-voz-gestiones.ts).
 *
 * `axes` carries the three independent fields a gestión records — `delivery` (did it reach the
 * device), `path` (what path the interaction took) and `outcome` (what came of it). These
 * replaced the single flat `outcome` enum; passing the old field here silently produced
 * delivery-less demo data, because the create schema strips unknown keys rather than rejecting
 * them, so the seed reported success while writing rows that were all `DISPATCHED`.
 */
const VOZ_SCENARIOS = [
  {
    hoursAgo: 2,
    axes: {
      delivery: "DELIVERED" as const,
      path: "ENGAGED" as const,
      outcome: "PAYMENT_PROMISE" as const
    },
    intentMetadata: { promisedAmount: 4820, promisedDate: daysFromNow(4) },
    ai: {
      aiSummary:
        "El cliente reconoce la deuda y se compromete a pagar el saldo completo el viernes. Tono cooperativo durante toda la llamada.",
      aiSentiment: "POSITIVE",
      aiDebtReason: "Falta de liquidez temporal",
      aiResult: "Promesa de pago",
      aiNextStep: "Enviar enlace de pago por SMS"
    },
    transcript: [
      { ai: "Buenas tardes, le llamo de Créditos Demo respecto a su cuenta. ¿Tiene un momento?" },
      { human: "Sí, dígame." },
      { ai: "Su cuenta registra un saldo pendiente. ¿Le gustaría regularizarlo?" },
      { human: "El viernes recibo mi pago y podría cubrirlo." },
      { ai: "Perfecto, registro su compromiso para el viernes y le envío el enlace por SMS." }
    ],
    durationSeconds: 134
  },
  {
    hoursAgo: 26,
    // Rang out. A delivery failure with a stated, retryable reason — and no interaction to
    // describe, so `path` and `outcome` stay null.
    axes: { delivery: "FAILED" as const, deliveryReason: "NO_ANSWER" as const },
    ai: {
      aiSummary:
        "No hubo respuesta del cliente; la llamada entró a buzón. Se recomienda reintentar.",
      aiSentiment: "NEUTRAL",
      aiResult: "Sin contacto",
      aiNextStep: "Reintentar mañana en horario laboral"
    },
    transcript: [
      { ai: "Buenas tardes, le llamamos de Créditos Demo. Por favor devuelva la llamada." }
    ],
    durationSeconds: 18
  },
  {
    hoursAgo: 72,
    axes: {
      delivery: "DELIVERED" as const,
      path: "ENGAGED" as const,
      outcome: "PAID" as const
    },
    ai: {
      aiSummary: "El cliente confirma que ya realizó el pago en línea esta mañana. Caso resuelto.",
      aiSentiment: "POSITIVE",
      aiDebtReason: "Olvido de fecha de pago",
      aiResult: "Pago confirmado",
      aiNextStep: "Cerrar gestión y verificar conciliación"
    },
    transcript: [
      { ai: "Buenas tardes, le contacto por su saldo pendiente." },
      { human: "Ya lo pagué esta mañana por la página." },
      { ai: "Excelente, muchas gracias. Doy por resuelta la gestión." }
    ],
    durationSeconds: 47
  }
];

/**
 * Seed a few gestiones across all three channels. Voz IA is written in two steps —
 * the dispatch record, then the transcript correlated by call ref — as the live
 * `call_record.sealed` webhook does, but in-process. Seeded calls have no Fonoster call
 * record, so the detail shows no recording.
 * SMS / Voz pregrabada are one-way: just the dispatch record with the sent content.
 */
async function seedGestiones(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  accounts: SeedAccount[],
  campaigns: { voiceAi: string; sms: string; prerecorded: string }
) {
  const contactLog = createCreateContactLog(db);
  const ingestVoiceEvent = createIngestVoiceEvent(db);

  // Voz IA — three scenarios on the first account.
  const vozAccount = accounts[0];
  for (let i = 0; i < VOZ_SCENARIOS.length; i++) {
    const s = VOZ_SCENARIOS[i];
    const callRef = `seed-voz-${Date.now()}-${i}`;
    const to = vozAccount.phone ?? phoneFor(100);
    await contactLog({
      portfolioAccountId: vozAccount.id,
      campaignId: campaigns.voiceAi,
      agentType: "VOICE_AI",
      contactedAt: hoursAgo(s.hoursAgo),
      ...s.axes,
      notes: "Seed Voz IA",
      debtAmountSnapshot: vozAccount.outstandingBalance,
      ...(s.intentMetadata ? { intentMetadata: s.intentMetadata } : {}),
      ...s.ai,
      durationSeconds: s.durationSeconds,
      // Top-level, not inside channelData: `ingestVoiceEvent` correlates on the indexed
      // `providerRef` column and explicitly does not read `channelData.providerRef`. Nesting it
      // meant the transcript below matched nothing, so every seeded Voz IA gestión silently
      // ended up with no transcript.
      providerRef: callRef,
      channelData: { from: "+18297340812", to }
    });
    await ingestVoiceEvent({ callRef, chatHistory: s.transcript });
    log(
      `Voz IA · ${s.axes.delivery}${"outcome" in s.axes ? ` · ${s.axes.outcome}` : ""} ` +
        `(${vozAccount.fullName})`
    );
  }

  // SMS — one-way reminder on the second account.
  const smsAccount = accounts[1] ?? accounts[0];
  await contactLog({
    portfolioAccountId: smsAccount.id,
    campaignId: campaigns.sms,
    agentType: "SMS",
    contactedAt: hoursAgo(5),
    // SMS has no inbound path, so `delivery` is the only axis it can carry — `path` and
    // `outcome` are rejected outright on a one-way channel.
    delivery: "DELIVERED",
    notes: "Seed SMS",
    debtAmountSnapshot: smsAccount.outstandingBalance,
    aiSummary:
      "Recordatorio de pago enviado por SMS. Canal de una vía; sin respuesta del cliente capturada.",
    channelData: {
      messageBody: renderTemplate(SMS_BODY, smsAccount),
      from: "+19842051452",
      to: smsAccount.phone ?? phoneFor(100)
    }
  });
  log(`SMS · DELIVERED (${smsAccount.fullName})`);

  // Voz pregrabada — one-way call on the third account, unanswered.
  const preAccount = accounts[2] ?? accounts[0];
  await contactLog({
    portfolioAccountId: preAccount.id,
    campaignId: campaigns.prerecorded,
    agentType: "VOICE_PRERECORDED",
    contactedAt: hoursAgo(48),
    // Unanswered, so no answered duration to report: the spec forbids recording `DELIVERED`
    // with a fabricated or zero duration, and a failure needs a reason to be actionable.
    delivery: "FAILED",
    deliveryReason: "NO_ANSWER",
    notes: "Seed Voz pregrabada",
    debtAmountSnapshot: preAccount.outstandingBalance,
    aiSummary:
      "La llamada no fue contestada; el mensaje pregrabado no llegó a reproducirse. Canal de una vía.",
    channelData: {
      messageBody: renderTemplate(SOFIA_SCRIPT, preAccount),
      to: preAccount.phone ?? phoneFor(100)
    }
  });
  log(`Voz pregrabada · FAILED · NO_ANSWER (${preAccount.fullName})`);
}

// --- Seed -------------------------------------------------------------------

async function main() {
  const identity = createIdentityClient(config.identity.endpoint);
  const db = prisma as never; // factories accept the narrowed @qcobro/common client types

  // 1. User -----------------------------------------------------------------
  console.log("User");
  try {
    await identity.createUser(USER);
    log(`created ${USER.email}`);
  } catch (err) {
    // Only a genuine ALREADY_EXISTS (gRPC code 6) means "reuse"; anything else (e.g.
    // 13 INTERNAL when Identity's database is missing) is a real failure — surface it.
    if ((err as { code?: number }).code !== 6) throw err;
    log(`${USER.email} already exists — reusing`);
  }
  let { accessToken } = await identity.exchangeCredentials({
    username: USER.email,
    password: USER.password
  });

  // The demo renders in Spanish: pin the user's console language (app-owned, keyed by the
  // Identity user ref, the token's `sub`), so a language switched during a demo is reset.
  const userRef = (
    JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8")) as {
      sub: string;
    }
  ).sub;
  await prisma.userSettings.upsert({
    where: { userRef },
    create: { userRef, language: "es" },
    update: { language: "es" }
  });
  log(`console language es`);

  // 2. Workspace ------------------------------------------------------------
  console.log("Workspace");
  const findWorkspace = async () =>
    (await identity.listWorkspaces(accessToken)).items.find((w) => w.name === WORKSPACE_NAME);
  let workspace = await findWorkspace();
  if (!workspace) {
    await identity.createWorkspace(WORKSPACE_NAME, accessToken);
    // Re-login so the new token's claims include the workspace membership.
    accessToken = (
      await identity.exchangeCredentials({ username: USER.email, password: USER.password })
    ).accessToken;
    workspace = await findWorkspace();
    log(`created "${WORKSPACE_NAME}"`);
  } else {
    log(`"${WORKSPACE_NAME}" already exists — reusing`);
  }
  if (!workspace) throw new Error("Workspace creation did not surface in listWorkspaces");
  const workspaceRef = workspace.accessKeyId;
  log(`workspaceRef ${workspaceRef}`);

  // Workspace settings: this is a Dominican demo (DOP, Santo Domingo time).
  await prisma.workspaceSettings.upsert({
    where: { workspaceRef },
    create: { workspaceRef, currency: "DOP", timezone: "America/Santo_Domingo" },
    update: { currency: "DOP", timezone: "America/Santo_Domingo" }
  });

  // 3. Portfolio + accounts -------------------------------------------------
  console.log("Portfolio");
  let portfolio = await prisma.portfolio.findFirst({
    where: { workspaceRef, name: PORTFOLIO.name }
  });
  if (!portfolio) {
    portfolio = await createCreatePortfolio(db, workspaceRef)(PORTFOLIO);
    log(`created "${PORTFOLIO.name}"`);
  } else {
    log(`"${PORTFOLIO.name}" already exists — reusing`);
  }
  const entries: InPortfolioEntry[] = ACCOUNTS.map((a, i) => ({
    ...a,
    status: "IN_PORTFOLIO",
    outstandingPrincipal: null,
    phone: phoneFor(100 + i)
  }));
  const sync = await createPortfolioSync(
    prisma,
    workspaceRef
  )({ portfolioId: portfolio.id, missingAccounts: "REMOVE", accounts: entries });
  // A rejected entry or a dropped value doesn't fail the call: check, so a renamed field can't
  // leave the demo short.
  const dropped = sync.warnings.filter((w) => w.code === "VALUE_DROPPED");
  if (sync.rejected.length > 0 || dropped.length > 0) {
    throw new Error(
      `seed accounts not stored as sent: ${JSON.stringify([sync.rejected, dropped])}`
    );
  }
  log(
    `accounts synced (${FORCE_PHONE ? `all → ${FORCE_PHONE}` : "distinct fictional phones"}): ${JSON.stringify(sync.accounts)}`
  );

  // 4. Agents ---------------------------------------------------------------
  console.log("Agents");
  const voiceApplications = config.fonoster
    ? new FonosterVoiceApplicationClient(config.fonoster)
    : null;
  const createAgent = createCreateAgentTemplate(db, workspaceRef, voiceApplications);

  async function ensureAgent(
    name: string,
    type: "VOICE_AI" | "VOICE_PRERECORDED" | "SMS",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    params: any
  ): Promise<string> {
    const existing = await prisma.agentTemplate.findFirst({ where: { workspaceRef, name, type } });
    if (existing) {
      log(`"${name}" (${type}) already exists — reusing`);
      return existing.id;
    }
    const created = await createAgent({ name, type, ...params });
    log(`created "${name}" (${type})`);
    return created.id;
  }

  const yaml = parseYaml(readFileSync(YAML_PATH, "utf8"));
  const juanId = await ensureAgent("Juan", "VOICE_AI", {
    voice: yaml.textToSpeech.config.voice,
    language: yaml.speechToText.config.languageCode,
    systemPrompt: yaml.intelligence.config.conversationSettings.systemPrompt,
    firstMessage: JUAN_FIRST_MESSAGE,
    fonosterAppName: "Juan Voz IA"
  });
  const smsId = await ensureAgent("Recordatorio SMS", "SMS", { messageBody: SMS_BODY });
  const sofiaId = await ensureAgent("Sofia", "VOICE_PRERECORDED", {
    voice: SOFIA_VOICE,
    language: "es-419",
    script: SOFIA_SCRIPT
  });

  // 5. Campaigns ------------------------------------------------------------
  console.log("Campaigns");
  const today = new Date();
  const createCampaign = createCreateCampaign(db, workspaceRef);
  const schedule = {
    portfolioIds: [portfolio.id],
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: "09:00",
    endTime: "18:00",
    maxAttemptsPerAccount: 5,
    maxAttemptsPerDay: 2
  };

  async function ensureCampaign(
    name: string,
    agentTemplateId: string,
    endMonths: number
  ): Promise<string> {
    const existing = await prisma.campaign.findFirst({ where: { workspaceRef, name } });
    if (existing) {
      log(`"${name}" already exists — reusing`);
      return existing.id;
    }
    const created = await createCampaign({
      name,
      agentTemplateId,
      startDate: isoDate(today),
      endDate: isoDate(addMonths(today, endMonths)),
      ...schedule
    });
    log(`created "${name}"`);
    return created.id;
  }

  const cobroId = await ensureCampaign("Cobro Compulsivo", juanId, 1);
  const recuperacionId = await ensureCampaign("Recuperación Q2 2026", smsId, 2);
  const premoraId = await ensureCampaign("Pre-mora Q2 2026", sofiaId, 2);

  // 6. Gestiones ------------------------------------------------------------
  // A handful of contact logs across all three channels so the Gestiones list +
  // detalle card have content. Voz IA is the dispatch record plus its transcript,
  // driven in-process instead of through the webhook.
  console.log("Gestiones");
  const accounts = await prisma.portfolioAccount.findMany({
    where: { portfolioId: portfolio.id, archivedAt: null },
    orderBy: { externalId: "asc" }
  });
  const existingGestiones = await prisma.accountContactLog.count({
    where: { portfolioAccount: { portfolioId: portfolio.id } }
  });
  if (existingGestiones > 0 || accounts.length === 0) {
    log(`${existingGestiones} gestiones already present — skipping`);
  } else {
    await seedGestiones(db, accounts, {
      voiceAi: cobroId,
      sms: recuperacionId,
      prerecorded: premoraId
    });
  }

  console.log("\nDone. Log in at the webapp with demo@qcobro.com / password123.");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error("\nSeed failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
