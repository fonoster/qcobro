import type {
  CreatePortfolioInput,
  UpdatePortfolioInput,
  DeletePortfolioInput
} from "../schemas/portfolios.js";

export interface PortfolioRecord {
  id: string;
  workspaceRef: string;
  name: string;
  clientId: string;
  accountCount: number;
  totalOutstandingBalance: number;
  lastSyncedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PortfolioAccountRecord {
  id: string;
  portfolioId: string;
  externalId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  preferredLanguage: string | null;
  bestTimeToCall: string | null;
  customerSegment: string | null;
  principalAmount: number;
  /** Principal still owed, from the last sync that wrote the account; null when not sent. */
  outstandingPrincipal: number | null;
  termsAmount: number;
  termsFrequency: string | null;
  termsLength: number;
  outstandingBalance: number;
  daysPastDue: number;
  missedInstallments: number;
  lastPaymentDate: Date | null;
  lastPaymentAmount: number | null;
  negotiationOptions: string | null;
  lastSyncedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** The loan columns a lender may not send: stored as null, read as 0. */
export type LoanColumn =
  | "principalAmount"
  | "termsAmount"
  | "termsLength"
  | "daysPastDue"
  | "missedInstallments";

/** An account as stored: a loan column the lender didn't send is null. */
export type StoredPortfolioAccount = Omit<PortfolioAccountRecord, LoanColumn> &
  Record<LoanColumn, number | null>;

/**
 * The contact fields corrected by hand, each with the value the client's file had when it was
 * first corrected. A key that is present marks the correction, even when its value is null (the
 * file had none). Internal to the API server: never part of a response.
 */
export type ContactCorrections = Partial<
  Pick<PortfolioAccountRecord, "fullName" | "phone" | "email">
>;

export interface PortfolioClient {
  portfolio: {
    findMany(args: {
      where?: { workspaceRef?: string; archivedAt?: Date | null };
      orderBy?: { createdAt: "asc" | "desc" };
    }): Promise<PortfolioRecord[]>;

    findFirstOrThrow(args: {
      where: { id: string; workspaceRef: string };
    }): Promise<PortfolioRecord>;

    create(args: {
      data: Omit<
        PortfolioRecord,
        "id" | "accountCount" | "lastSyncedAt" | "archivedAt" | "createdAt" | "updatedAt"
      > & { accountCount?: number; lastSyncedAt?: Date | null };
    }): Promise<PortfolioRecord>;

    update(args: {
      where: { id: string };
      data: Partial<Omit<PortfolioRecord, "id" | "createdAt" | "updatedAt">>;
    }): Promise<PortfolioRecord>;

    delete(args: { where: { id: string } }): Promise<PortfolioRecord>;
  };

  portfolioAccount: {
    findMany(args: {
      where: { portfolioId: string; archivedAt?: null };
      select?: Record<string, boolean>;
      orderBy?: { fullName: "asc" | "desc" };
      take?: number;
      skip?: number;
    }): Promise<StoredPortfolioAccount[]>;

    count(args: { where: { portfolioId: string; archivedAt?: null } }): Promise<number>;

    aggregate(args: {
      where: { portfolioId: string; archivedAt?: null };
      _sum: { outstandingBalance: true; outstandingPrincipal: true };
      _count: { outstandingPrincipal: true };
    }): Promise<{
      _sum: { outstandingBalance: number | null; outstandingPrincipal: number | null };
      _count: { outstandingPrincipal: number };
    }>;

    create(args: {
      data: Omit<PortfolioAccountRecord, "id" | "archivedAt" | "createdAt" | "updatedAt"> & {
        archivedAt?: Date | null;
      };
    }): Promise<StoredPortfolioAccount>;

    update(args: {
      where: { portfolioId_externalId: { portfolioId: string; externalId: string } };
      data: Partial<
        Omit<
          PortfolioAccountRecord,
          "id" | "portfolioId" | "externalId" | "createdAt" | "updatedAt"
        >
      > & { contactCorrections?: ContactCorrections; syncRejectedAt?: null };
    }): Promise<StoredPortfolioAccount>;

    updateMany(args: {
      where: { portfolioId: string; id: { in: string[] } };
      data: { archivedAt: Date };
    }): Promise<{ count: number }>;
  };

  $transaction<T>(fn: (tx: PortfolioClient) => Promise<T>): Promise<T>;
}

/** What `portfolios.sync` writes a portfolio's totals and daily principal through. */
export type PortfolioTotalsTx = Omit<PortfolioClient, "$transaction"> & {
  /** Row lock on the portfolio: overlapping syncs of one portfolio run one after the other. */
  $queryRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
  portfolioDailyPrincipal: {
    upsert(args: {
      where: { portfolioId_day: { portfolioId: string; day: Date } };
      create: { portfolioId: string; day: Date; assignedPrincipal: number | null };
      update: { assignedPrincipal: number | null };
    }): Promise<unknown>;
  };
};

export interface UpdateAccountTx {
  $queryRaw(query: TemplateStringsArray, ...values: unknown[]): Promise<unknown>;
  portfolioAccount: {
    findFirst(args: {
      where: { portfolioId: string; externalId: string; archivedAt: null };
    }): Promise<(StoredPortfolioAccount & { contactCorrections: ContactCorrections }) | null>;

    update(args: {
      where: { id: string };
      data: ContactCorrections & { contactCorrections: ContactCorrections };
      omit: { contactCorrections: true };
    }): Promise<StoredPortfolioAccount>;
  };
}

export interface UpdateAccountClient {
  $transaction<T>(
    fn: (tx: UpdateAccountTx) => Promise<T>,
    options?: { timeout?: number }
  ): Promise<T>;
}

export type { CreatePortfolioInput, UpdatePortfolioInput, DeletePortfolioInput };

/** Where a `portfolios.sync` entry was found: its list and its position in it. */
export interface SyncEntryRef {
  list: "accounts" | "recentPayments";
  index: number;
  externalId: string;
  /** On an entry of `recentPayments` that carries one. */
  paymentId?: string;
}

export interface SyncRejectedEntry extends SyncEntryRef {
  errors: { field: string; code: string; message: string }[];
}

export interface SyncWarning {
  code: string;
  message: string;
  count: number;
  /** The first 100 entries the warning concerns. */
  entries: (SyncEntryRef & { field?: string })[];
}

export interface PortfolioSyncResult {
  dryRun: boolean;
  accounts: {
    /** IN_PORTFOLIO, never seen. */
    created: number;
    /**
     * IN_PORTFOLIO, was in the portfolio, and a stored value changed: a field, a hand correction
     * that ended, or a hold this entry released.
     */
    updated: number;
    /** IN_PORTFOLIO, had left. */
    returned: number;
    /** A leaving status that replaced a different stored one, UNKNOWN included. */
    corrected: number;
    /**
     * An entry that changed nothing: IN_PORTFOLIO identical to the stored account, or a leaving
     * status the account already had (or that came too late to change it).
     */
    unchanged: number;
    /** A leaving status for an externalId never in the portfolio; nothing is stored. */
    notFound: number;
    /** Accounts that left in this call, by status. */
    left: Record<"CAUGHT_UP" | "PAID_OFF" | "WRITTEN_OFF" | "OTHER" | "UNKNOWN", number>;
    /** Accounts in the portfolio that `accounts` did not name; with REMOVE it equals left.UNKNOWN. */
    notListed: number;
    /** Accounts in the portfolio after the call. */
    inPortfolio: number;
    /** Per field: accounts whose stored value this call emptied. */
    cleared: Record<string, number>;
  };
  recentPayments: {
    created: number;
    updated: number;
    voided: number;
    unchanged: number;
    /** Not stored, by why. */
    ignored: Record<"UNKNOWN_ACCOUNT" | "OUTSIDE_STAY" | "TOO_OLD" | "VOIDED", number>;
  };
  rejected: SyncRejectedEntry[];
  warnings: SyncWarning[];
}
