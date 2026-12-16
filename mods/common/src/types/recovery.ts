import type { ExitReasonInput } from "../schemas/portfolios.js";
import type { ContactCorrections } from "./portfolios.js";

export type ExitReason = ExitReasonInput | "UNKNOWN";

/**
 * What was happening with an account when it paid: its gestiones of the 7 calendar days ending
 * on the payment's date. Computed when the payment is stored or corrected, so it survives later
 * edits or deletion of the campaigns it names.
 */
export interface RecoveryContext {
  /** `touches > 0`. */
  hasGestion: boolean;
  touches: number;
  /** Distinct non-null campaigns among those gestiones, with the name at the time. */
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
  /** Whole days from `lastTouch.contactedAt` to the end of the payment's date. */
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
  payments: PaymentsResult;
}

/** What a sync did with each payment it was sent. */
export interface PaymentsResult {
  created: number;
  updated: number;
  removed: number;
  /** Already stored with the same date and amount, or a removal of one that isn't stored. */
  unchanged: number;
  /** Sum of the created and updated payments. */
  amount: number;
  /** externalIds that were never in the portfolio; their payments are skipped. */
  unknownAccounts: string[];
  /** Payments another portfolio of the workspace already has; skipped here. */
  inOtherPortfolio: { paymentId: string; externalId: string; portfolioId: string }[];
}

/** The account fields the sync reads to detect exits and hand corrections. */
export interface SyncAccountState {
  id: string;
  externalId: string;
  archivedAt: Date | null;
  missedInstallments: number;
  termsAmount: number;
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
  missedInstallments: number;
  termsAmount: number;
  /** Unread. New exits store the empty context, which releases before payments need. */
  context: RecoveryContext;
  classifiedAt: Date | null;
  reenteredAt: Date | null;
}

export interface PaymentCreate {
  portfolioId: string;
  portfolioAccountId: string;
  paymentId: string;
  /** UTC midnight of the calendar date. */
  date: Date;
  amount: number;
  hasGestion: boolean;
  lastTouchAgentType: string | null;
  lastTouchOutcome: string | null;
  daysSinceLastTouch: number | null;
  campaignIds: string[];
  context: RecoveryContext;
}

/** A stored payment as the sync compares it, with its account's externalId. */
export interface StoredPayment {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  paymentId: string;
  date: Date;
  amount: number;
  portfolioAccount: { externalId: string };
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
 * The Prisma surface exits are written through, inside one interactive transaction.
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

/** What the sync adds to {@link RecoveryTx} to store payments. */
export interface PaymentTx {
  /** Advisory lock on the workspace's payments, held until the transaction ends. */
  $executeRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<number>;
  payment: {
    findMany(args: { where: Where; select: Where }): Promise<StoredPayment[]>;
    createMany(args: { data: PaymentCreate[] }): Promise<{ count: number }>;
    update(args: { where: { id: string }; data: PaymentCreate }): Promise<unknown>;
    deleteMany(args: { where: Where }): Promise<{ count: number }>;
  };
  accountContactLog: {
    findMany(args: { where: Where; select: Where }): Promise<ContactLogTouch[]>;
  };
}

export interface RecoverySummary {
  /** Σ amount of the payments dated in the period with a gestión in the 7 days before. */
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
}

export interface RecoveryBreakdownRow {
  key: string;
  /** Campaign name for CAMPAIGN rows; null otherwise. */
  name: string | null;
  amount: number;
  count: number;
}

export interface RecoveryBreakdown {
  /** False only for CAMPAIGN: a payment counts in full for every campaign that touched its account. */
  additive: boolean;
  rows: RecoveryBreakdownRow[];
}

/** One payment the client sent. */
export interface RecoveryListItem {
  id: string;
  portfolioId: string;
  portfolioAccountId: string;
  externalId: string;
  fullName: string;
  paymentId: string;
  /** Calendar date, `YYYY-MM-DD`. */
  date: string;
  amount: number;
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

/** The Prisma surface the recovery read procedures query. */
export interface RecoveryReadClient {
  payment: {
    findMany(args: {
      where: Where;
      select?: Where;
      include?: Where;
      orderBy?: Where[];
      take?: number;
      skip?: number;
    }): Promise<Record<string, unknown>[]>;
    count(args: { where: Where }): Promise<number>;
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
