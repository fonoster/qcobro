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

type Where = Record<string, unknown>;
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
