import {
  localDateString,
  startOfLocalDay,
  type ContactLogTouch,
  type PaymentCreate,
  type PaymentEntryInput,
  type PaymentsResult,
  type SyncAccountsTx
} from "@qcobro/common";
import { businessError } from "../businessError.js";
import { dateOnly } from "../recovery/averageAssignedPrincipal.js";
import {
  buildRecoveryContext,
  CONTACT_LOG_TOUCH_SELECT,
  contextColumns
} from "./recoveryContext.js";

// Keeps every query under Postgres's 32,767 bind variables: a call can carry over 100,000 payments.
const BATCH_SIZE = 10_000;

const STORED_PAYMENT_SELECT = {
  id: true,
  portfolioId: true,
  portfolioAccountId: true,
  paymentId: true,
  date: true,
  amount: true,
  portfolioAccount: { select: { externalId: true } }
} as const;

const paymentKey = (p: { externalId: string; paymentId: string }) =>
  JSON.stringify([p.externalId, p.paymentId]);

// Any older payment date is a typo, such as year 0026.
const OLDEST_PAYMENT_DATE = "2000-01-01";

/**
 * Rejects the call when a payment is dated before 2000, or after today in the workspace's timezone.
 */
export function checkPaymentDates(payments: PaymentEntryInput[], timezone: string): void {
  const tooOld = payments.find((p) => p.date < OLDEST_PAYMENT_DATE);
  if (tooOld) {
    throw businessError(
      "payments",
      `payment "${tooOld.paymentId}" has a date before 2000 (${tooOld.date})`
    );
  }
  const today = localDateString(new Date(), timezone);
  const future = payments.find((p) => p.date > today);
  if (future) {
    throw businessError(
      "payments",
      `payment "${future.paymentId}" has a future date (${future.date})`
    );
  }
}

/**
 * Makes the workspace's syncs that carry payments run one after the other, so two portfolios
 * can't both miss the other's copy of a payment and store it twice.
 */
export async function lockPayments(
  tx: Pick<SyncAccountsTx, "$executeRaw">,
  workspaceRef: string
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"payments:" + workspaceRef}, 0))`;
}

/** The 7 calendar days ending on `date`, as the `(from, to]` range a snapshot covers. */
function snapshotRange(date: string, timezone: string): { from: Date; to: Date } {
  const localMidnight = (offset: number) => {
    const day = dateOnly(date);
    day.setUTCDate(day.getUTCDate() + offset);
    return startOfLocalDay(day.toISOString().slice(0, 10), timezone).getTime();
  };
  return { from: new Date(localMidnight(-6) - 1), to: new Date(localMidnight(1) - 1) };
}

interface ApplyPaymentsInput {
  portfolioId: string;
  workspaceRef: string;
  timezone: string;
  payments: PaymentEntryInput[];
  /** The id of every account the portfolio has, archived ones included, by externalId. */
  accountIds: Map<string, string>;
}

/**
 * Stores the payments of one sync. Only new and changed payments are written: clients resend
 * whole months.
 */
export async function applyPayments(
  tx: SyncAccountsTx,
  input: ApplyPaymentsInput
): Promise<PaymentsResult> {
  const result: PaymentsResult = {
    created: 0,
    updated: 0,
    removed: 0,
    unchanged: 0,
    amount: 0,
    unknownAccounts: [],
    inOtherPortfolio: []
  };
  for (let i = 0; i < input.payments.length; i += BATCH_SIZE) {
    const payments = input.payments.slice(i, i + BATCH_SIZE);
    await applyBatch(tx, { ...input, payments }, result);
  }
  result.unknownAccounts = [...new Set(result.unknownAccounts)];
  return result;
}

/** Applies one batch and adds its counts to `result`. */
async function applyBatch(
  tx: SyncAccountsTx,
  { portfolioId, workspaceRef, timezone, payments, accountIds }: ApplyPaymentsInput,
  result: PaymentsResult
): Promise<void> {
  const paidAccountIds = new Set<string>();
  for (const { externalId } of payments) {
    const accountId = accountIds.get(externalId);
    if (accountId) paidAccountIds.add(accountId);
  }
  const times = payments.map((p) => dateOnly(p.date).getTime());
  const here = await tx.payment.findMany({
    where: { portfolioAccountId: { in: [...paidAccountIds] } },
    select: STORED_PAYMENT_SELECT
  });
  const elsewhere = await tx.payment.findMany({
    where: {
      paymentId: { in: [...new Set(payments.map((p) => p.paymentId))] },
      date: {
        gte: new Date(Math.min(...times)),
        lte: new Date(Math.max(...times))
      },
      portfolioId: { not: portfolioId },
      portfolio: { workspaceRef }
    },
    select: STORED_PAYMENT_SELECT
  });
  const keyOf = (p: (typeof here)[number]) =>
    paymentKey({ externalId: p.portfolioAccount.externalId, paymentId: p.paymentId });
  const storedHere = new Map(here.map((p) => [keyOf(p), p]));
  const dateElsewhere = (key: string, date: Date) => `${key} ${date.getTime()}`;
  const storedElsewhere = new Map(elsewhere.map((p) => [dateElsewhere(keyOf(p), p.date), p]));

  const toDelete: string[] = [];
  const toWrite: { entry: PaymentEntryInput; accountId: string; storedId?: string }[] = [];
  for (const entry of payments) {
    const key = paymentKey(entry);
    const date = dateOnly(entry.date);
    const stored = storedHere.get(key);

    const other = storedElsewhere.get(dateElsewhere(key, date));
    if (other) {
      result.inOtherPortfolio.push({
        paymentId: entry.paymentId,
        externalId: entry.externalId,
        portfolioId: other.portfolioId
      });
      if (stored) toDelete.push(stored.id);
      continue;
    }

    const accountId = accountIds.get(entry.externalId);
    if (!accountId) {
      result.unknownAccounts.push(entry.externalId);
    } else if (entry.amount === 0) {
      if (stored) {
        toDelete.push(stored.id);
        result.removed++;
      } else {
        result.unchanged++;
      }
    } else if (
      stored &&
      stored.amount === entry.amount &&
      stored.date.getTime() === date.getTime()
    ) {
      result.unchanged++;
    } else {
      toWrite.push({ entry, accountId, storedId: stored?.id });
      if (stored) result.updated++;
      else result.created++;
      result.amount += entry.amount;
    }
  }

  if (toDelete.length > 0) await tx.payment.deleteMany({ where: { id: { in: toDelete } } });
  if (toWrite.length === 0) return;

  const ranges = new Map<string, { from: Date; to: Date }>();
  for (const { entry } of toWrite) {
    if (!ranges.has(entry.date)) ranges.set(entry.date, snapshotRange(entry.date, timezone));
  }
  const bounds = [...ranges.values()];
  const logs = await tx.accountContactLog.findMany({
    where: {
      portfolioAccountId: { in: [...new Set(toWrite.map((w) => w.accountId))] },
      contactedAt: {
        gt: new Date(Math.min(...bounds.map((r) => r.from.getTime()))),
        lte: new Date(Math.max(...bounds.map((r) => r.to.getTime())))
      }
    },
    select: CONTACT_LOG_TOUCH_SELECT
  });
  const logsByAccount = new Map<string, ContactLogTouch[]>();
  for (const log of logs) {
    const own = logsByAccount.get(log.portfolioAccountId);
    if (own) own.push(log);
    else logsByAccount.set(log.portfolioAccountId, [log]);
  }

  const created: PaymentCreate[] = [];
  for (const { entry, accountId, storedId } of toWrite) {
    const { from, to } = ranges.get(entry.date)!;
    const context = buildRecoveryContext(logsByAccount.get(accountId) ?? [], accountId, from, to);
    const data: PaymentCreate = {
      portfolioId,
      portfolioAccountId: accountId,
      paymentId: entry.paymentId,
      date: dateOnly(entry.date),
      amount: entry.amount,
      ...contextColumns(context),
      context
    };
    if (storedId) await tx.payment.update({ where: { id: storedId }, data });
    else created.push(data);
  }
  if (created.length > 0) await tx.payment.createMany({ data: created });
}
