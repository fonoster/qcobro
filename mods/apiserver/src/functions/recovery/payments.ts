import {
  localDateString,
  startOfLocalDay,
  type RecoveryContext,
  type RecoveryReadClient
} from "@qcobro/common";
import { accountStays } from "../portfolios/syncPayments.js";
import type { ExitStatus } from "../portfolios/syncPlan.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// Keeps every `in` list under Postgres's 32,767 bind variables.
const IN_BATCH = 10_000;
/** A delivered gestión counts on the payment's date or in this many days before it. */
const GESTION_DAYS = 7;
/** A promise counts when due no more than this many days before the payment's date. */
const PROMISE_GRACE_DAYS = 3;

/** A gestión as the con gestión rule reads it. */
export interface Touch {
  id: string;
  campaignId: string | null;
  campaign: { name: string } | null;
  agentType: string;
  delivery: string;
  path: string | null;
  outcome: string | null;
  contactedAt: Date;
  portfolioAccount: { externalId: string; portfolio: { clientId: string } };
}

const TOUCH_SELECT = {
  id: true,
  campaignId: true,
  campaign: { select: { name: true } },
  agentType: true,
  delivery: true,
  path: true,
  outcome: true,
  contactedAt: true,
  portfolioAccount: { select: { externalId: true, portfolio: { select: { clientId: true } } } }
} as const;

interface PaymentRow {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  paymentId: string;
  date: Date | null;
  amount: number | null;
  source: "CLIENT" | "CONSOLE";
  createdAt: Date;
  portfolio: { clientId: string };
  portfolioAccount: {
    externalId: string;
    fullName: string;
    createdAt: Date;
    archivedAt: Date | null;
    exits: { reason: ExitStatus; exitedAt: Date; reenteredAt: Date | null }[];
  };
}

/** A stored payment of the period with what the read decides about it. */
export interface ReadPayment {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  clientId: string;
  externalId: string;
  fullName: string;
  paymentId: string;
  /** `YYYY-MM-DD`. */
  date: string;
  amount: number;
  source: "CLIENT" | "CONSOLE";
  createdAt: Date;
  /** False for a console payment a client payment of the same stay replaced. */
  counted: boolean;
  context: RecoveryContext;
  /** The gestión whose campaign, channel and outcome the breakdown uses; null sin gestión. */
  keyTouch: Touch | null;
}

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/** A calendar date as the UTC midnight it is stored and compared as. */
const dateOnly = (date: string) => new Date(`${date}T00:00:00Z`);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const shiftDays = (date: string, days: number) =>
  isoDay(new Date(dateOnly(date).getTime() + days * DAY_MS));
const loanKey = (clientId: string, externalId: string) => `${clientId}\u0000${externalId}`;
const byContactedAt = (a: Touch, b: Touch) => a.contactedAt.getTime() - b.contactedAt.getTime();

function contextOf(touches: Touch[], keyTouch: Touch | null, day: string, timeZone: string) {
  const campaigns = new Map<string, string>();
  for (const t of touches) {
    if (t.campaignId && !campaigns.has(t.campaignId)) {
      campaigns.set(t.campaignId, t.campaign?.name ?? "");
    }
  }
  const context: RecoveryContext = {
    hasGestion: keyTouch !== null,
    touches: touches.length,
    activeCampaigns: [...campaigns].map(([id, name]) => ({ id, name })),
    lastTouch: keyTouch
      ? {
          contactLogId: keyTouch.id,
          agentType: keyTouch.agentType,
          delivery: keyTouch.delivery,
          path: keyTouch.path,
          outcome: keyTouch.outcome,
          contactedAt: keyTouch.contactedAt.toISOString()
        }
      : null,
    daysSinceLastTouch: keyTouch
      ? Math.round(
          (dateOnly(day).getTime() -
            dateOnly(localDateString(keyTouch.contactedAt, timeZone)).getTime()) /
            DAY_MS
        )
      : null
  };
  return context;
}

/**
 * Which console payments still count: a console payment counts only while no client payment,
 * not voided, is stored for its account dated in the same stay.
 */
async function consoleCounted(
  client: RecoveryReadClient,
  payments: PaymentRow[],
  now: Date,
  timeZone: string
): Promise<Set<string>> {
  const consoles = payments.filter((p) => p.source === "CONSOLE");
  if (consoles.length === 0) return new Set();
  const accountIds = [...new Set(consoles.map((p) => p.portfolioAccountId))];
  const clientDates = new Map<string, string[]>();
  for (const batch of chunks(accountIds, IN_BATCH)) {
    const rows = (await client.payment.findMany({
      where: { portfolioAccountId: { in: batch }, source: "CLIENT", voidedAt: null },
      select: { portfolioAccountId: true, date: true }
    })) as unknown as { portfolioAccountId: string; date: Date | null }[];
    for (const row of rows) {
      if (!row.date) continue;
      clientDates.set(row.portfolioAccountId, [
        ...(clientDates.get(row.portfolioAccountId) ?? []),
        isoDay(row.date)
      ]);
    }
  }
  const counted = new Set<string>();
  for (const p of consoles) {
    const day = isoDay(p.date!);
    const stay = accountStays(p.portfolioAccount, now, timeZone).find(
      (s) => s.from <= day && day <= s.to
    ) ?? { from: day, to: day };
    const replaced = (clientDates.get(p.portfolioAccountId) ?? []).some(
      (d) => stay.from <= d && d <= stay.to
    );
    if (!replaced) counted.add(p.id);
  }
  return counted;
}

/**
 * The payments of a workspace, or one portfolio, dated from `from` to `to` (both included,
 * compared as calendar dates) and not voided, each with whether it counts and whether it is con
 * gestión. Con gestión is computed now, from the gestiones as they are:
 *
 * - a gestión with `delivery: DELIVERED` of the loan (same externalId, any portfolio with the
 *   same clientId) has `contactedAt` on the payment's date or in the 7 days before it, in the
 *   workspace's timezone; or
 * - a promise of the loan, recorded by such a gestión on or before the payment's date, whatever
 *   its delivery and status, is due no more than 3 days before the payment's date.
 */
export async function readPayments(
  client: RecoveryReadClient,
  workspaceRef: string,
  input: { from: string; to: string; portfolioId?: string },
  timeZone: string,
  now = new Date()
): Promise<ReadPayment[]> {
  const rows = (await client.payment.findMany({
    where: {
      portfolio: { workspaceRef },
      ...(input.portfolioId ? { portfolioId: input.portfolioId } : {}),
      voidedAt: null,
      date: { gte: dateOnly(input.from), lte: dateOnly(input.to) }
    },
    select: {
      id: true,
      portfolioId: true,
      portfolioAccountId: true,
      paymentId: true,
      date: true,
      amount: true,
      source: true,
      createdAt: true,
      portfolio: { select: { clientId: true } },
      portfolioAccount: {
        select: {
          externalId: true,
          fullName: true,
          createdAt: true,
          archivedAt: true,
          exits: { select: { reason: true, exitedAt: true, reenteredAt: true } }
        }
      }
    }
  })) as unknown as PaymentRow[];
  const payments = rows.filter((p) => p.date !== null && p.amount !== null);
  if (payments.length === 0) return [];

  const consoles = await consoleCounted(client, payments, now, timeZone);

  const days = payments.map((p) => isoDay(p.date!)).sort();
  const first = days[0]!;
  const last = days.at(-1)!;
  const clientIds = [...new Set(payments.map((p) => p.portfolio.clientId))];
  const externalIds = [...new Set(payments.map((p) => p.portfolioAccount.externalId))];
  const afterLast = startOfLocalDay(shiftDays(last, 1), timeZone);

  const touchesByLoan = new Map<string, Touch[]>();
  const promisesByLoan = new Map<string, { dueDay: string; log: Touch }[]>();
  const keyOf = (t: Touch) =>
    loanKey(t.portfolioAccount.portfolio.clientId, t.portfolioAccount.externalId);
  for (const batch of chunks(externalIds, IN_BATCH)) {
    const loan = {
      externalId: { in: batch },
      portfolio: { workspaceRef, clientId: { in: clientIds } }
    };
    const touches = (await client.accountContactLog.findMany({
      where: {
        delivery: "DELIVERED",
        contactedAt: {
          gte: startOfLocalDay(shiftDays(first, -GESTION_DAYS), timeZone),
          lt: afterLast
        },
        portfolioAccount: loan
      },
      select: TOUCH_SELECT
    })) as unknown as Touch[];
    for (const t of touches)
      touchesByLoan.set(keyOf(t), [...(touchesByLoan.get(keyOf(t)) ?? []), t]);

    const promises = (await client.paymentPromise.findMany({
      where: {
        dueDate: { gte: dateOnly(shiftDays(first, -PROMISE_GRACE_DAYS)) },
        contactLog: { contactedAt: { lt: afterLast }, portfolioAccount: loan }
      },
      select: { dueDate: true, contactLog: { select: TOUCH_SELECT } }
    })) as unknown as { dueDate: Date; contactLog: Touch }[];
    for (const p of promises) {
      const key = keyOf(p.contactLog);
      promisesByLoan.set(key, [
        ...(promisesByLoan.get(key) ?? []),
        { dueDay: isoDay(p.dueDate), log: p.contactLog }
      ]);
    }
  }

  return payments.map((p) => {
    const day = isoDay(p.date!);
    const key = loanKey(p.portfolio.clientId, p.portfolioAccount.externalId);
    const since = shiftDays(day, -GESTION_DAYS);
    let touches = (touchesByLoan.get(key) ?? [])
      .filter((t) => {
        const local = localDateString(t.contactedAt, timeZone);
        return since <= local && local <= day;
      })
      .sort(byContactedAt);
    if (touches.length === 0) {
      const kept = (promisesByLoan.get(key) ?? [])
        .filter(
          (pr) =>
            localDateString(pr.log.contactedAt, timeZone) <= day &&
            pr.dueDay >= shiftDays(day, -PROMISE_GRACE_DAYS)
        )
        .map((pr) => pr.log)
        .sort(byContactedAt);
      touches = kept.slice(-1);
    }
    const keyTouch = touches.at(-1) ?? null;
    return {
      id: p.id,
      portfolioId: p.portfolioId,
      portfolioAccountId: p.portfolioAccountId,
      clientId: p.portfolio.clientId,
      externalId: p.portfolioAccount.externalId,
      fullName: p.portfolioAccount.fullName,
      paymentId: p.paymentId,
      date: day,
      amount: p.amount!,
      source: p.source,
      createdAt: p.createdAt,
      counted: p.source === "CLIENT" || consoles.has(p.id),
      context: contextOf(touches, keyTouch, day, timeZone),
      keyTouch
    };
  });
}

/**
 * The counted payments a total adds up. In one portfolio, all of them. Across portfolios, a
 * payment several portfolios of one client hold (same externalId and paymentId) counts once:
 * the copy that is con gestión, else the earliest stored.
 */
export function countedPayments(payments: ReadPayment[], portfolioId?: string): ReadPayment[] {
  const counted = payments.filter((p) => p.counted);
  if (portfolioId) return counted;
  const chosen = new Map<string, ReadPayment>();
  for (const p of counted) {
    const key = `${loanKey(p.clientId, p.externalId)}\u0000${p.paymentId}`;
    const current = chosen.get(key);
    const better =
      !current ||
      (p.context.hasGestion && !current.context.hasGestion) ||
      (p.context.hasGestion === current.context.hasGestion &&
        p.createdAt.getTime() < current.createdAt.getTime());
    if (better) chosen.set(key, p);
  }
  return [...chosen.values()];
}
