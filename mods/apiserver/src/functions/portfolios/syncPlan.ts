import type {
  ContactCorrections,
  LeavingStatus,
  PortfolioSyncResult,
  SyncEntryRef,
  SyncWarning
} from "@qcobro/common";
import { codedError } from "../businessError.js";
import { applyContactCorrections } from "./contactCorrections.js";
import { OPTIONAL_FIELDS, type AccountValues, type CheckedEntry } from "./syncEntries.js";

/** How long after an exit a correction or an undoing return is still taken. */
export const CORRECTION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type ExitStatus = LeavingStatus | "UNKNOWN";

/** An account of the portfolio as the sync reads it, with its latest exit not re-entered. */
export interface ExistingAccount {
  id: string;
  externalId: string;
  archivedAt: Date | null;
  syncRejectedAt: Date | null;
  contactCorrections: ContactCorrections;
  values: AccountValues;
  latestExit: { id: string; reason: ExitStatus; exitedAt: Date } | null;
}

/** What an IN_PORTFOLIO entry writes over an existing account. */
export interface AccountWrite {
  account: ExistingAccount;
  values: AccountValues;
  contactCorrections: ContactCorrections;
}

/** What the accounts of a call add to its result; the payments add the rest. */
export type AccountsResult = Omit<PortfolioSyncResult, "dryRun" | "recentPayments">;

export interface SyncPlan {
  result: AccountsResult;
  creates: { externalId: string; values: AccountValues }[];
  /** Only those whose stored values, corrections or hold change. */
  updates: AccountWrite[];
  /** `undo`: within the window of an UNKNOWN exit; otherwise a new stay. */
  returns: (AccountWrite & { undo: boolean })[];
  leaves: { account: ExistingAccount; status: ExitStatus }[];
  corrections: { account: ExistingAccount; status: LeavingStatus }[];
  /** Accounts in the portfolio whose entry was rejected and that aren't held yet. */
  holds: ExistingAccount[];
}

const PAID = new Set<ExitStatus>(["CAUGHT_UP", "PAID_OFF"]);
export const isPaid = (status: ExitStatus) => PAID.has(status);

const WARNING_MESSAGES: Record<string, string> = {
  VALUE_DROPPED: "values that were not usable were stored empty",
  NO_CONTACT_DATA: "accounts in the portfolio have neither phone nor email",
  PRINCIPAL_ABOVE_BALANCE: "outstandingPrincipal is above outstandingBalance",
  STATUS_NOT_CHANGED:
    "a different leaving status arrived more than 7 days after the exit; the exit keeps its status",
  LARGE_REMOVAL: "more than half of the accounts in the portfolio left as UNKNOWN"
};

const sameValue = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

const sameValues = (a: AccountValues, b: AccountValues) =>
  (Object.keys(a) as (keyof AccountValues)[]).every((key) => sameValue(a[key], b[key]));

/**
 * Decides what a `portfolios.sync` call does to each account, from the checked entries and the
 * portfolio as stored, and counts it. Writes nothing: the caller applies the plan.
 *
 * Throws EMPTY_REMOVE when REMOVE has no IN_PORTFOLIO entry and would remove accounts as missing.
 */
export function planSync(
  entries: CheckedEntry[],
  existing: ExistingAccount[],
  missingAccounts: "REMOVE" | "KEEP",
  now: Date
): SyncPlan {
  const byExternalId = new Map(existing.map((a) => [a.externalId, a]));
  const named = new Set(entries.map((e) => e.externalId));
  const active = existing.filter((a) => a.archivedAt === null);
  const notListed = active.filter((a) => !named.has(a.externalId));

  if (
    missingAccounts === "REMOVE" &&
    notListed.length > 0 &&
    !entries.some((e) => e.status === "IN_PORTFOLIO")
  ) {
    throw codedError([
      {
        field: "accounts",
        code: "EMPTY_REMOVE",
        message:
          `REMOVE with no IN_PORTFOLIO entry would remove ${notListed.length} accounts as ` +
          "missing: send the accounts that left with a leaving status, or use KEEP"
      }
    ]);
  }

  const plan: SyncPlan = {
    result: {
      accounts: {
        created: 0,
        updated: 0,
        returned: 0,
        corrected: 0,
        unchanged: 0,
        notFound: 0,
        left: { CAUGHT_UP: 0, PAID_OFF: 0, WRITTEN_OFF: 0, OTHER: 0, UNKNOWN: 0 },
        notListed: notListed.length,
        inPortfolio: 0,
        cleared: {}
      },
      rejected: [],
      warnings: []
    },
    creates: [],
    updates: [],
    returns: [],
    leaves: [],
    corrections: [],
    holds: []
  };
  const counts = plan.result.accounts;
  const warnings = new Map<string, { count: number; entries: SyncWarning["entries"] }>();
  const warn = (code: string, entry?: SyncEntryRef & { field?: string }) => {
    const w = warnings.get(code) ?? { count: 0, entries: [] };
    w.count++;
    if (entry && w.entries.length < 100) w.entries.push(entry);
    warnings.set(code, w);
  };
  const ref = (e: CheckedEntry): SyncEntryRef => ({
    list: "accounts",
    index: e.index,
    externalId: e.externalId
  });

  /** The values an entry leaves stored, hand corrections applied, and what it emptied. */
  const write = (account: ExistingAccount, values: AccountValues): AccountWrite => {
    const { contactCorrections, ...contact } = applyContactCorrections(account.contactCorrections, {
      fullName: values.fullName,
      phone: values.phone,
      email: values.email
    });
    const merged = {
      ...values,
      fullName: contact.fullName ?? account.values.fullName,
      phone: "phone" in contact ? (contact.phone ?? null) : account.values.phone,
      email: "email" in contact ? (contact.email ?? null) : account.values.email
    };
    for (const [field, column] of Object.entries(OPTIONAL_FIELDS)) {
      if (account.values[column] !== null && merged[column] === null) {
        counts.cleared[field] = (counts.cleared[field] ?? 0) + 1;
      }
    }
    return { account, values: merged, contactCorrections };
  };

  for (const entry of entries) {
    const account = byExternalId.get(entry.externalId);

    if (entry.kind === "rejected") {
      plan.result.rejected.push({ ...ref(entry), errors: entry.errors });
      if (
        account &&
        account.archivedAt === null &&
        account.syncRejectedAt === null &&
        !plan.holds.includes(account)
      ) {
        plan.holds.push(account);
      }
      continue;
    }

    if (entry.kind === "in") {
      for (const field of entry.dropped) warn("VALUE_DROPPED", { ...ref(entry), field });
      const { values } = entry;
      if (
        values.outstandingPrincipal !== null &&
        values.outstandingPrincipal > values.outstandingBalance
      ) {
        warn("PRINCIPAL_ABOVE_BALANCE", ref(entry));
      }
      let stored = values;
      if (!account) {
        plan.creates.push({ externalId: entry.externalId, values });
        counts.created++;
      } else if (account.archivedAt === null) {
        const w = write(account, values);
        stored = w.values;
        const changed =
          !sameValues(account.values, w.values) ||
          account.syncRejectedAt !== null ||
          JSON.stringify(account.contactCorrections) !== JSON.stringify(w.contactCorrections);
        // `lastSyncedAt` alone isn't a change: an identical entry counts as unchanged.
        if (changed) {
          plan.updates.push(w);
          counts.updated++;
        } else {
          counts.unchanged++;
        }
      } else {
        const w = write(account, values);
        stored = w.values;
        const exit = account.latestExit;
        const undo =
          exit !== null &&
          exit.reason === "UNKNOWN" &&
          now.getTime() - exit.exitedAt.getTime() <= CORRECTION_WINDOW_MS;
        plan.returns.push({ ...w, undo });
        counts.returned++;
      }
      if (stored.phone === null && stored.email === null) warn("NO_CONTACT_DATA", ref(entry));
      continue;
    }

    // A leaving status.
    if (!account) {
      counts.notFound++;
    } else if (account.archivedAt === null) {
      plan.leaves.push({ account, status: entry.status });
      counts.left[entry.status]++;
    } else {
      const exit = account.latestExit;
      if (exit === null || exit.reason === entry.status) {
        counts.unchanged++;
      } else if (
        exit.reason === "UNKNOWN" ||
        now.getTime() - exit.exitedAt.getTime() <= CORRECTION_WINDOW_MS
      ) {
        plan.corrections.push({ account, status: entry.status });
        counts.corrected++;
      } else {
        warn("STATUS_NOT_CHANGED", ref(entry));
        counts.unchanged++;
      }
    }
  }

  if (missingAccounts === "REMOVE") {
    for (const account of notListed) plan.leaves.push({ account, status: "UNKNOWN" });
    counts.left.UNKNOWN = notListed.length;
    if (notListed.length >= 10 && notListed.length > active.length / 2) {
      warnings.set("LARGE_REMOVAL", { count: notListed.length, entries: [] });
    }
  }

  counts.inPortfolio =
    active.length - plan.leaves.length + plan.creates.length + plan.returns.length;
  plan.result.warnings = [...warnings].map(([code, w]) => ({
    code,
    message: WARNING_MESSAGES[code],
    ...w
  }));
  return plan;
}
