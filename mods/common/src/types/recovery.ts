import type { ExitReasonInput } from "../schemas/portfolios.js";
import type { ContactCorrections } from "./portfolios.js";

export type ExitReason = ExitReasonInput | "UNKNOWN";

/**
 * The gestiones behind a payment, computed when read from the gestiones as they are then: the
 * delivered ones of the loan (same externalId, any portfolio with the same clientId) with
 * `contactedAt` on the payment's date or in the 7 days before it, or, when there are none, the
 * gestión that recorded a promise of the loan due no more than 3 days before the payment.
 * Older exits store an empty one.
 */
export interface RecoveryContext {
  /** Whether the payment is con gestión. */
  hasGestion: boolean;
  /** The gestiones that make it con gestión. */
  touches: number;
  /** Distinct non-null campaigns among those gestiones, with their current name. */
  activeCampaigns: { id: string; name: string }[];
  lastTouch: {
    contactLogId: string;
    agentType: string;
    delivery: string;
    path: string | null;
    outcome: string | null;
    /** ISO 8601. */
    contactedAt: string;
  } | null;
  /** Whole days from the local day of `lastTouch.contactedAt` to the payment's date. */
  daysSinceLastTouch: number | null;
}

export interface SyncResult {
  created: number;
  updated: number;
  /** Accounts archived by this call, from exits in any mode or UNKNOWN exits in REPLACE. */
  archived: number;
  total: number;
  /**
   * Exits this call created, by reason; `classified` counts UNKNOWN exits given a reason by
   * this call (not added to the per-reason counters); `skipped` counts no-op exit entries.
   */
  exitsByReason: Record<ExitReason, number> & { classified: number; skipped: number };
}

/** The account fields the sync reads to detect exits and hand corrections. */
export interface SyncAccountState {
  id: string;
  externalId: string;
  archivedAt: Date | null;
  missedInstallments: number | null;
  termsAmount: number | null;
  lastSyncedAt: Date | null;
  createdAt: Date;
  contactCorrections: ContactCorrections;
}

export interface AccountExitRecord {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  reason: ExitReason;
  exitedAt: Date;
  previousSyncAt: Date;
  missedInstallments: number | null;
  termsAmount: number | null;
  context: RecoveryContext;
  classifiedAt: Date | null;
  reenteredAt: Date | null;
}

/** One gestión as the snapshot reads it. */
export interface ContactLogTouch {
  id: string;
  portfolioAccountId: string;
  campaignId: string | null;
  campaign: { name: string } | null;
  agentType: string;
  delivery: string;
  path: string | null;
  outcome: string | null;
  contactedAt: Date;
}

type Where = Record<string, unknown>;

/**
 * The Prisma surface exits are recorded through, inside one interactive transaction.
 * Arguments are Prisma's own shapes; the sync and classify functions are the only callers.
 */
export interface RecoveryTx {
  /** Row lock on the portfolio: overlapping syncs of one portfolio run one after the other. */
  $queryRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
  accountExit: {
    findMany(args: { where: Where; orderBy?: Where }): Promise<AccountExitRecord[]>;
    createMany(args: { data: Omit<AccountExitRecord, "classifiedAt" | "reenteredAt">[] }): Promise<{
      count: number;
    }>;
    updateMany(args: { where: Where; data: Where }): Promise<{ count: number }>;
  };
  paymentPromise: {
    findMany(args: { where: Where; select: Where }): Promise<{ portfolioAccountId: string }[]>;
    updateMany(args: { where: Where; data: Where }): Promise<{ count: number }>;
  };
}

export interface RecoverySummary {
  /** Σ amount of the counted payments dated in the period that are con gestión. */
  recovered: number;
  count: number;
  withoutGestion: number;
  withoutGestionCount: number;
  /** Open UNKNOWN exits now (not bound to the period), with the same portfolio filter. */
  pendingExits: number;
  currency: string;
  /**
   * Mean of the portfolio's daily outstanding principal over the period's days with a known
   * total. Null without `portfolioId`, or when no day has one.
   */
  averageAssignedPrincipal: number | null;
  /** Active accounts with no stored `outstandingPrincipal` now. Null without `portfolioId`. */
  accountsWithoutPrincipal: number | null;
  /**
   * The counted payments, with and without gestión, dated on the period's days with a known
   * total, over `averageAssignedPrincipal` (0.0427 is 4.27%). Null without `portfolioId`, or
   * when the average is null or 0.
   */
  collectionRate: number | null;
  /** Days of the period, up to today, with a known principal total. Null without `portfolioId`. */
  knownDays: number | null;
  /** Days of the period, up to today. Null without `portfolioId`. */
  periodDays: number | null;
}

export interface RecoveryBreakdownRow {
  key: string;
  /** Campaign name for CAMPAIGN rows; null otherwise. */
  name: string | null;
  amount: number;
  count: number;
}

export interface RecoveryBreakdown {
  /** Always true: each payment counts once, under the keys of the gestión behind it. */
  additive: boolean;
  rows: RecoveryBreakdownRow[];
}

export interface RecoveryListItem {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  externalId: string;
  fullName: string;
  /** The client's own id for the payment. */
  paymentId: string;
  /** The day the customer paid, `YYYY-MM-DD`. */
  date: string;
  amount: number;
  source: "CLIENT" | "CONSOLE";
  /** False for a console payment that a client payment of the same stay replaced. */
  counted: boolean;
  context: RecoveryContext;
}

export interface ExitListItem {
  id: string;
  externalId: string;
  fullName: string;
  reason: ExitReason;
  exitedAt: Date;
  /** The account's stored values when it left. */
  missedInstallments: number;
  termsAmount: number;
  classifiedAt: Date | null;
}

export interface ClassifyExitsResult {
  classified: number;
  promisesMet: number;
}

type Rows = Promise<Record<string, unknown>[]>;

/** The Prisma surface the recovery read procedures query. */
export interface RecoveryReadClient {
  payment: {
    findMany(args: { where: Where; select: Where }): Rows;
  };
  accountContactLog: {
    findMany(args: { where: Where; select: Where }): Rows;
  };
  paymentPromise: {
    findMany(args: { where: Where; select: Where }): Rows;
  };
  accountExit: {
    findMany(args: {
      where: Where;
      include?: Where;
      orderBy?: Where;
      take?: number;
      skip?: number;
    }): Promise<Record<string, unknown>[]>;
    count(args: { where: Where }): Promise<number>;
  };
  portfolioAccount: {
    count(args: { where: Where }): Promise<number>;
  };
  portfolioDailyPrincipal: {
    findMany(args: {
      where: Where;
      select: Where;
      orderBy: Where;
    }): Promise<{ day: Date; assignedPrincipal: number | null }[]>;
  };
}
