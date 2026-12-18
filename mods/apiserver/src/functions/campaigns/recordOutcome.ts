import {
  createContactLogSchema,
  withErrorHandlingAndValidation,
  type AccountContactLogRecord,
  type CampaignClient,
  type CampaignTriggerRecord,
  type Outcome,
  type CreateContactLogInput
} from "@qcobro/common";

/**
 * Hard outcomes that set a global, cross-campaign `intentStatus`. `OPT_OUT` and
 * `WRONG_PARTY` are recorded on the gestión and set no account flag — the engine does not
 * infer suppression from an identity/opt-out claim made during an interaction (that is an
 * explicit, labelled decision on the workspace Do Not Contact list; see issue #101).
 */
function globalIntentFor(outcome: Outcome | null): "INTENT_MET" | null {
  switch (outcome) {
    case "RESOLVED":
    case "PAID":
      return "INTENT_MET";
    default:
      return null;
  }
}

function triggerNumber(
  triggers: CampaignTriggerRecord[],
  type: CampaignTriggerRecord["type"],
  key: string,
  fallback: number
): number {
  const trigger = triggers.find((t) => t.type === type);
  const value = trigger?.config?.[key];
  return typeof value === "number" ? value : fallback;
}

/**
 * Parse a date the LLM autopilot extracted from free text into a *valid* Date, or null.
 * Vague replies ("mañana", "next week") yield an Invalid Date — which is a Date object, not
 * null, so it would slip past a `?? fallback` guard and reach Prisma as `new Date("Invalid
 * Date")`. Collapse those to null so callers fall back to a real date.
 */
function parseValidDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

/** The columns a gestión carries, derived from the input (minus correlation). */
function logData(params: CreateContactLogInput, contactedAt: Date): Record<string, unknown> {
  return {
    portfolioAccountId: params.portfolioAccountId,
    campaignId: params.campaignId ?? null,
    agentTemplateId: params.agentTemplateId ?? null,
    paymentPromiseId: params.paymentPromiseId ?? null,
    agentType: params.agentType,
    contactedAt,
    durationSeconds: params.durationSeconds ?? null,
    delivery: params.delivery,
    deliveryReason: params.deliveryReason ?? null,
    path: params.path ?? null,
    outcome: params.outcome ?? null,
    notes: params.notes ?? null,
    debtAmountSnapshot: params.debtAmountSnapshot ?? null,
    aiSummary: params.aiSummary ?? null,
    aiSentiment: params.aiSentiment ?? null,
    aiDebtReason: params.aiDebtReason ?? null,
    aiResult: params.aiResult ?? null,
    aiNextStep: params.aiNextStep ?? null,
    intentMetadata: params.intentMetadata ?? null,
    channelData: params.channelData ?? null,
    providerRef: params.providerRef ?? null,
    providerMessageId: params.providerMessageId ?? null
  };
}

/** Outcomes that imply a payment commitment QCobro can adjudicate (→ a PaymentPromise). */
function isPaymentOutcome(outcome: Outcome | null): boolean {
  return outcome === "PAYMENT_PROMISE";
}

/**
 * Applies the outcome-driven effects of a gestión (no attempt counting — that is
 * {@link reserveAttempt}'s job): the global `intentStatus` on hard outcomes, a linked
 * `PaymentPromise` for payment outcomes only (idempotent via the `@@unique([contactLogId])`
 * guard), and the campaign-local `suppressUntil` (Lever B), fed by the promise due date or
 * a requested callback time.
 */
async function applyOutcomeEffectsTx(
  tx: CampaignClient,
  log: AccountContactLogRecord,
  params: CreateContactLogInput,
  effectiveOutcome: Outcome | null
): Promise<void> {
  // The stored value: an enrichment never moves a gestión's contactedAt.
  const contactedAt = log.contactedAt;
  const meta = params.intentMetadata ?? {};

  // Global hard-outcome suppression.
  const intentStatus = globalIntentFor(effectiveOutcome);
  if (intentStatus) {
    await tx.portfolioAccount.update({
      where: { id: params.portfolioAccountId },
      data: { intentStatus }
    });
  }

  // PaymentPromise for payment outcomes only — guarded so a re-delivered outcome doesn't
  // duplicate (one promise per gestión). Non-payment outcomes create no tracked entity.
  let promiseDueDate: Date | null = null;
  const isPayment = isPaymentOutcome(effectiveOutcome);

  if (isPayment) {
    const amount = typeof meta.promisedAmount === "number" ? meta.promisedAmount : null;
    promiseDueDate = parseValidDate(meta.promisedDate);

    const existing = await tx.paymentPromise.findFirst({
      where: { contactLogId: log.id }
    });
    if (!existing) {
      await tx.paymentPromise.create({
        data: {
          contactLogId: log.id,
          portfolioAccountId: params.portfolioAccountId,
          amount,
          dueDate: promiseDueDate ?? contactedAt,
          status: "PENDING"
        }
      });
    }
  }

  // Campaign-local suppression from the outcome (Lever B).
  if (params.campaignId) {
    const triggers = await tx.campaignTrigger.findMany({
      where: { campaignId: params.campaignId }
    });

    let suppressUntil: Date | null = null;
    if (isPayment) {
      const suppressDays = triggerNumber(triggers, "PAYMENT_PROMISE", "suppressDays", 7);
      suppressUntil = promiseDueDate ?? addDays(contactedAt, suppressDays);
    } else if (effectiveOutcome === "CALLBACK_REQUESTED") {
      const requested = parseValidDate(meta.requestedDate);
      const suppressHours = triggerNumber(triggers, "CALLBACK_REQUESTED", "suppressHours", 24);
      suppressUntil = requested ?? addHours(contactedAt, suppressHours);
    }

    if (suppressUntil) {
      await tx.campaignAccountState.upsert({
        where: {
          campaignId_portfolioAccountId: {
            campaignId: params.campaignId,
            portfolioAccountId: params.portfolioAccountId
          }
        },
        // Reserve normally creates the row first; guard the create branch with zeroed
        // counters in case an outcome arrives without a prior reservation.
        create: {
          campaignId: params.campaignId,
          portfolioAccountId: params.portfolioAccountId,
          attemptCount: 0,
          attemptsToday: 0,
          suppressUntil
        },
        update: { suppressUntil }
      });
    }
  }
}

/**
 * Writes (or enriches) the single gestión for an attempt and applies its outcome
 * effects — but does NOT count the attempt ({@link reserveAttempt} owns counters).
 *
 * Correlated by `providerRef`: when a row with that ref exists, it is enriched in place
 * (one gestión per attempt). `delivery` only ever advances — once a prior callback moved it
 * off `DISPATCHED` (to `DELIVERED` or `FAILED`), a later write SHALL NOT move it back to
 * `DISPATCHED` or flip it between `DELIVERED`/`FAILED`; its `deliveryReason` travels with it.
 * `path`/`outcome` merge forward: a null incoming value never overwrites a non-null
 * stored value. `contactedAt` is set when the gestión is created and never changed: an
 * enrichment that brings another one (a reply days later) leaves it, so a payment's con gestión
 * window and the suppression it feeds read the first contact. When no `providerRef` is given, a
 * new gestión is always created.
 *
 * The enrichment UPDATE names only the columns this call has a new value for. Nothing is
 * written back from the earlier read: the read takes no row lock, so a concurrent writer (a
 * Voz IA `call.ended` finalizing the row between this read and this write) would otherwise
 * be rolled back to the stale values.
 */
export async function recordOutcomeTx(
  tx: CampaignClient,
  params: CreateContactLogInput
): Promise<AccountContactLogRecord> {
  const contactedAt = new Date(params.contactedAt);
  const existing = params.providerRef
    ? await tx.accountContactLog.findFirst({ where: { providerRef: params.providerRef } })
    : null;

  let log: AccountContactLogRecord;
  let effectiveOutcome: Outcome | null = params.outcome ?? null;

  if (existing) {
    const data = logData(params, contactedAt);
    delete data.contactedAt;

    // delivery only ever advances. An incoming DISPATCHED is never a new value, so it isn't
    // written; a DELIVERED/FAILED is pinned to the stored value once the row has left
    // DISPATCHED.
    if (params.delivery === "DISPATCHED") {
      delete data.delivery;
      delete data.deliveryReason;
    } else if (existing.delivery !== "DISPATCHED") {
      data.delivery = existing.delivery;
      data.deliveryReason = existing.deliveryReason;
    }

    // Enrichment arrives piecemeal from several sources — the dispatch writes the template and
    // notes, the channel webhook writes the duration, the AI pass writes the insights — and
    // each one calls this with only the fields it knows. `logData` rebuilds every column from
    // the input, so a column this call has no value for is left out of the update: a later
    // signal may add a value or replace one, never erase one (e.g. a Voz IA outcome decision
    // wiping the duration `call.ended` stored moments earlier).
    const MERGE_FORWARD = [
      "campaignId",
      "agentTemplateId",
      "paymentPromiseId",
      "durationSeconds",
      "notes",
      "debtAmountSnapshot",
      "aiSummary",
      "aiSentiment",
      "aiDebtReason",
      "aiResult",
      "aiNextStep",
      "intentMetadata",
      "path",
      "outcome",
      // A correlation key, but merged rather than pinned like `providerRef` below: the
      // dispatch write sets it and every later enrichment call omits it, so pinning would be
      // equivalent — while merging also covers a dispatch-time write that arrives second.
      // Losing it would silently orphan every subsequent Resend delivery/open event.
      "providerMessageId"
    ] as const;
    for (const field of MERGE_FORWARD) {
      if (data[field] === null) delete data[field];
    }
    effectiveOutcome = params.outcome ?? existing.outcome ?? null;

    // Preserve the original correlation; merge channel data only when this call brings some.
    data.providerRef = existing.providerRef;
    if (params.channelData) {
      data.channelData = { ...(existing.channelData ?? {}), ...params.channelData };
    } else {
      delete data.channelData;
    }
    log = await tx.accountContactLog.update({ where: { id: existing.id }, data });
  } else {
    log = await tx.accountContactLog.create({ data: logData(params, contactedAt) });
  }

  await applyOutcomeEffectsTx(tx, log, params, effectiveOutcome);
  return log;
}

/** Factory: record/enrich a gestión in its own transaction. */
export function createRecordOutcome(client: CampaignClient) {
  const fn = (params: CreateContactLogInput) =>
    client.$transaction((tx) => recordOutcomeTx(tx, params));
  return withErrorHandlingAndValidation(fn, createContactLogSchema);
}
