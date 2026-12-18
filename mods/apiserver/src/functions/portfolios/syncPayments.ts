import { localDateString, type PortfolioSyncResult, type SyncRejectedEntry } from "@qcobro/common";
import { CORRECTION_WINDOW_MS, type ExitStatus } from "./syncPlan.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far back a payment is stored or corrected, in days before today. */
const PAYMENT_WINDOW_DAYS = 90;

/** A `paymentId` with this prefix is stored as the console's, whoever sends it. */
const CONSOLE_PREFIX = "console-";

export type PaymentsResult = PortfolioSyncResult["recentPayments"];
type Ignored = keyof PaymentsResult["ignored"];

/** A period the account was in the portfolio, as local days, both included. */
export interface Stay {
  from: string;
  to: string;
}

/** An account of the portfolio with its stays, for the payments that name it. */
export interface PaymentAccount {
  id: string;
  externalId: string;
  stays: Stay[];
}

export interface StoredPayment {
  id: string;
  portfolioAccountId: string;
  paymentId: string;
  date: Date | null;
  amount: number | null;
  voidedAt: Date | null;
}

interface EntryError {
  field: string;
  code: "REQUIRED" | "INVALID_VALUE" | "FUTURE_DATE" | "DUPLICATE";
  message: string;
}

interface PaymentBase {
  index: number;
  /** Trimmed. */
  externalId: string;
}

export type CheckedPayment =
  | (PaymentBase & { kind: "rejected"; paymentId?: string; errors: EntryError[] })
  | (PaymentBase & { kind: "payment"; paymentId: string; date: string; amount: number })
  | (PaymentBase & { kind: "void"; paymentId: string });

export interface PaymentPlan {
  result: PaymentsResult;
  rejected: SyncRejectedEntry[];
  creates: {
    portfolioAccountId: string;
    paymentId: string;
    date: string | null;
    amount: number | null;
    voided: boolean;
    source: "CLIENT" | "CONSOLE";
  }[];
  updates: { id: string; date: string; amount: number }[];
  /** Stored payments to void. */
  voids: string[];
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const isRealDate = (v: string) =>
  DATE_PATTERN.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const absent = (v: unknown) => v === undefined || v === null;

/** The calendar date `days` before `date`, both "YYYY-MM-DD". */
const daysBefore = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

/** A stored date (midnight UTC) as its calendar date. */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Checks each payment on its own. A void needs only its ids; any other payment needs a real
 * `date` no later than `today` and an `amount` above 0. Shape errors were already refused.
 */
export function checkPaymentEntries(
  entries: Record<string, unknown>[],
  today: string
): CheckedPayment[] {
  return entries.map((entry, index): CheckedPayment => {
    const externalId = (entry.externalId as string).trim();
    const errors: EntryError[] = [];

    let paymentId: string | undefined;
    if (absent(entry.paymentId)) {
      errors.push({ field: "paymentId", code: "REQUIRED", message: "paymentId is required" });
    } else if (typeof entry.paymentId !== "string" || entry.paymentId.trim() === "") {
      errors.push({
        field: "paymentId",
        code: "INVALID_VALUE",
        message: "paymentId must be a non-empty string"
      });
    } else {
      paymentId = entry.paymentId.trim();
    }

    const voidedValid = absent(entry.voided) || typeof entry.voided === "boolean";
    if (!voidedValid) {
      errors.push({
        field: "voided",
        code: "INVALID_VALUE",
        message: "voided must be true or false"
      });
    }
    // A void ignores date and amount; with an unusable `voided` there is no telling which it is.
    if (voidedValid && entry.voided !== true) {
      const { date, amount } = entry;
      if (absent(date)) {
        errors.push({ field: "date", code: "REQUIRED", message: "date is required" });
      } else if (typeof date !== "string" || !isRealDate(date)) {
        errors.push({
          field: "date",
          code: "INVALID_VALUE",
          message: "date must be a date written YYYY-MM-DD"
        });
      } else if (date > today) {
        errors.push({
          field: "date",
          code: "FUTURE_DATE",
          message: `date ${date} is after today (${today}) in the workspace's timezone`
        });
      }
      if (absent(amount)) {
        errors.push({ field: "amount", code: "REQUIRED", message: "amount is required" });
      } else if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        errors.push({ field: "amount", code: "INVALID_VALUE", message: "amount must be above 0" });
      }
    }

    if (errors.length > 0) return { index, externalId, paymentId, kind: "rejected", errors };
    if (entry.voided === true) return { index, externalId, paymentId: paymentId!, kind: "void" };
    return {
      index,
      externalId,
      paymentId: paymentId!,
      kind: "payment",
      date: entry.date as string,
      amount: entry.amount as number
    };
  });
}

/**
 * The stays of one account in its portfolio, as local days: from the day it was created, split
 * at each exit and resumed at its re-entry. An UNKNOWN exit undone within 7 days doesn't split
 * it. An account archived without an exit row (before exits were recorded) ends at archivedAt.
 */
export function accountStays(
  account: {
    createdAt: Date;
    archivedAt: Date | null;
    exits: { reason: ExitStatus; exitedAt: Date; reenteredAt: Date | null }[];
  },
  now: Date,
  timeZone: string
): Stay[] {
  const day = (d: Date) => localDateString(d, timeZone);
  const exits = [...account.exits].sort((a, b) => a.exitedAt.getTime() - b.exitedAt.getTime());
  const stays: Stay[] = [];
  let from: string | null = day(account.createdAt);
  for (const exit of exits) {
    const undone =
      exit.reason === "UNKNOWN" &&
      exit.reenteredAt !== null &&
      exit.reenteredAt.getTime() - exit.exitedAt.getTime() <= CORRECTION_WINDOW_MS;
    if (undone) continue;
    stays.push({ from: from!, to: day(exit.exitedAt) });
    if (exit.reenteredAt === null) {
      from = null;
      break;
    }
    from = day(exit.reenteredAt);
  }
  if (from !== null) {
    stays.push({ from, to: account.archivedAt === null ? day(now) : day(account.archivedAt) });
  }
  return stays;
}

const inStay = (stays: Stay[], date: string) => stays.some((s) => s.from <= date && date <= s.to);

/**
 * Decides what each payment of a `portfolios.sync` call does, against the accounts of the
 * portfolio after the call's accounts were applied and the payments already stored for them.
 * Writes nothing: the caller applies the plan.
 *
 * Entries for one account and `paymentId` act as one: a void among them wins, identical ones
 * count once (the repeats as `unchanged`, or `ignored.VOIDED` behind a void), and different ones
 * are all rejected as DUPLICATE.
 */
export function planPayments(
  checked: CheckedPayment[],
  accounts: PaymentAccount[],
  stored: StoredPayment[],
  today: string
): PaymentPlan {
  const cutoff = daysBefore(today, PAYMENT_WINDOW_DAYS);
  const byExternalId = new Map(accounts.map((a) => [a.externalId, a]));
  const key = (accountRef: string, paymentId: string) => JSON.stringify([accountRef, paymentId]);
  const storedByKey = new Map(stored.map((p) => [key(p.portfolioAccountId, p.paymentId), p]));

  const plan: PaymentPlan = {
    result: {
      created: 0,
      updated: 0,
      voided: 0,
      unchanged: 0,
      ignored: { UNKNOWN_ACCOUNT: 0, OUTSIDE_STAY: 0, TOO_OLD: 0, VOIDED: 0 }
    },
    rejected: [],
    creates: [],
    updates: [],
    voids: []
  };
  const { result } = plan;
  const reject = (entry: CheckedPayment, errors: EntryError[]) =>
    plan.rejected.push({
      list: "recentPayments",
      index: entry.index,
      externalId: entry.externalId,
      ...(entry.paymentId === undefined ? {} : { paymentId: entry.paymentId }),
      errors
    });

  const groups = new Map<string, Exclude<CheckedPayment, { kind: "rejected" }>[]>();
  for (const entry of checked) {
    if (entry.kind === "rejected") {
      reject(entry, entry.errors);
      continue;
    }
    const k = key(entry.externalId, entry.paymentId);
    groups.set(k, [...(groups.get(k) ?? []), entry]);
  }

  type Outcome = "created" | "updated" | "voided" | "unchanged" | Ignored;
  for (const group of groups.values()) {
    const lead = group.find((e) => e.kind === "void") ?? group[0];
    if (lead.kind === "payment") {
      const differs = group.some(
        (e) => e.kind === "payment" && (e.date !== lead.date || e.amount !== lead.amount)
      );
      if (differs) {
        for (const entry of group) {
          reject(entry, [
            {
              field: "paymentId",
              code: "DUPLICATE",
              message: `payment "${entry.paymentId}" of "${entry.externalId}" appears more than once with different values`
            }
          ]);
        }
        continue;
      }
    }

    const decide = (): Outcome => {
      const account = byExternalId.get(lead.externalId);
      if (!account) return "UNKNOWN_ACCOUNT";
      const current = storedByKey.get(key(account.id, lead.paymentId));
      if (current?.voidedAt) return lead.kind === "void" ? "unchanged" : "VOIDED";

      if (lead.kind === "void") {
        if (current) {
          if (current.date !== null && isoDay(current.date) < cutoff) return "TOO_OLD";
          plan.voids.push(current.id);
        } else {
          plan.creates.push({
            portfolioAccountId: account.id,
            paymentId: lead.paymentId,
            date: null,
            amount: null,
            voided: true,
            source: lead.paymentId.startsWith(CONSOLE_PREFIX) ? "CONSOLE" : "CLIENT"
          });
        }
        return "voided";
      }

      if (current && current.date !== null) {
        const storedDate = isoDay(current.date);
        if (storedDate === lead.date && current.amount === lead.amount) return "unchanged";
        if (storedDate < cutoff || lead.date < cutoff) return "TOO_OLD";
        if (!inStay(account.stays, lead.date)) return "OUTSIDE_STAY";
        plan.updates.push({ id: current.id, date: lead.date, amount: lead.amount });
        return "updated";
      }
      if (lead.date < cutoff) return "TOO_OLD";
      if (!inStay(account.stays, lead.date)) return "OUTSIDE_STAY";
      plan.creates.push({
        portfolioAccountId: account.id,
        paymentId: lead.paymentId,
        date: lead.date,
        amount: lead.amount,
        voided: false,
        source: lead.paymentId.startsWith(CONSOLE_PREFIX) ? "CONSOLE" : "CLIENT"
      });
      return "created";
    };

    const count = (outcome: Outcome) => {
      if (outcome in result.ignored) result.ignored[outcome as Ignored]++;
      else result[outcome as Exclude<Outcome, Ignored>]++;
    };
    const outcome = decide();
    count(outcome);
    for (const entry of group) {
      if (entry === lead) continue;
      if (outcome in result.ignored) count(outcome);
      else if (lead.kind === "void") count(entry.kind === "void" ? "unchanged" : "VOIDED");
      else count("unchanged");
    }
  }

  plan.rejected.sort((a, b) => a.index - b.index);
  return plan;
}
