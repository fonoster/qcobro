import { z } from "zod";

/** What an entry says about its account: in the portfolio, or one of the ways out. */
export const SYNC_STATUSES = [
  "IN_PORTFOLIO",
  "CAUGHT_UP",
  "PAID_OFF",
  "WRITTEN_OFF",
  "OTHER"
] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

/** The ways out an integrator can send. QCobro adds `UNKNOWN` for an account not named. */
export type LeavingStatus = Exclude<SyncStatus, "IN_PORTFOLIO">;

/** An account's status as read back: the sent ones plus `UNKNOWN`, which only QCobro sets. */
export type AccountStatus = SyncStatus | "UNKNOWN";

/** Every key an entry may carry. A leaving entry may carry the others; they are ignored. */
export const SYNC_ENTRY_FIELDS = [
  "externalId",
  "status",
  "fullName",
  "outstandingBalance",
  "outstandingPrincipal",
  "phone",
  "email",
  "preferredLanguage",
  "bestTimeToCall",
  "customerSegment",
  "originalPrincipal",
  "installmentAmount",
  "installmentFrequency",
  "totalInstallments",
  "daysPastDue",
  "missedInstallments",
  "lastPaymentDate",
  "lastPaymentAmount",
  "negotiationOptions"
] as const;

/** Every key a payment in `recentPayments` may carry. */
export const PAYMENT_ENTRY_FIELDS = [
  "externalId",
  "paymentId",
  "date",
  "amount",
  "voided"
] as const;

const TOP_LEVEL_FIELDS = [
  "portfolioId",
  "missingAccounts",
  "accounts",
  "recentPayments",
  "dryRun"
] as const;

export interface InPortfolioEntry {
  externalId: string;
  status: "IN_PORTFOLIO";
  fullName: string;
  outstandingBalance: number;
  outstandingPrincipal: number | null;
  phone?: string | null;
  email?: string | null;
  preferredLanguage?: string | null;
  bestTimeToCall?: string | null;
  customerSegment?: string | null;
  originalPrincipal?: number | null;
  installmentAmount?: number | null;
  installmentFrequency?: string | null;
  totalInstallments?: number | null;
  daysPastDue?: number | null;
  missedInstallments?: number | null;
  lastPaymentDate?: string | null;
  lastPaymentAmount?: number | null;
  negotiationOptions?: string | null;
}

export interface LeavingEntry {
  externalId: string;
  status: LeavingStatus;
}

export type AccountEntry = InPortfolioEntry | LeavingEntry;

/** A payment the lender received for one account, sent again in every call while it is recent. */
export interface PaymentEntry {
  externalId: string;
  /** The lender's own id for the payment; never changes. */
  paymentId: string;
  /** "YYYY-MM-DD", the day the customer paid, in the workspace's timezone. */
  date?: string;
  /** Above 0. */
  amount?: number;
  /** true: the payment no longer exists; date and amount are then ignored. */
  voided?: boolean;
}

export interface PortfolioSyncInput {
  portfolioId: string;
  /** What happens to the accounts in the portfolio that `accounts` doesn't name. */
  missingAccounts: "REMOVE" | "KEEP";
  accounts: AccountEntry[];
  /** The payments of the last days, sent in every call; QCobro keeps those that fall in a stay. */
  recentPayments?: PaymentEntry[];
  /** true: check and count, save nothing. */
  dryRun?: boolean;
}

/** QCobro's own codes for a failed `portfolios.sync` call. The list may grow. */
export type SyncErrorCode =
  | "REQUIRED"
  | "INVALID_VALUE"
  | "UNKNOWN_FIELD"
  | "EMPTY_REMOVE"
  | "FIELD_UNUSABLE";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Adds an issue that carries a QCobro code: `ValidationError` reports `params.code` instead of
 * the validator's `custom`.
 */
export function addSyncIssue(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  code: SyncErrorCode,
  message: string
): void {
  ctx.addIssue({ code: "custom", path, message, params: { code } });
}

function checkUnknownKeys(
  value: Record<string, unknown>,
  known: readonly string[],
  path: (string | number)[],
  ctx: z.RefinementCtx
): void {
  for (const key of Object.keys(value)) {
    if (!known.includes(key)) {
      addSyncIssue(ctx, [...path, key], "UNKNOWN_FIELD", `${key} is not a field of this call`);
    }
  }
}

function checkShape(input: unknown, ctx: z.RefinementCtx): void {
  if (!isObject(input)) {
    addSyncIssue(ctx, [], "INVALID_VALUE", "the input must be an object");
    return;
  }
  checkUnknownKeys(input, TOP_LEVEL_FIELDS, [], ctx);

  if (input.portfolioId === undefined) {
    addSyncIssue(ctx, ["portfolioId"], "REQUIRED", "portfolioId is required");
  } else if (typeof input.portfolioId !== "string" || input.portfolioId === "") {
    addSyncIssue(ctx, ["portfolioId"], "INVALID_VALUE", "portfolioId must be a non-empty string");
  }

  if (input.missingAccounts === undefined) {
    addSyncIssue(
      ctx,
      ["missingAccounts"],
      "REQUIRED",
      "missingAccounts is required: REMOVE or KEEP"
    );
  } else if (input.missingAccounts !== "REMOVE" && input.missingAccounts !== "KEEP") {
    addSyncIssue(
      ctx,
      ["missingAccounts"],
      "INVALID_VALUE",
      "missingAccounts must be REMOVE or KEEP"
    );
  }

  if (input.dryRun !== undefined && typeof input.dryRun !== "boolean") {
    addSyncIssue(ctx, ["dryRun"], "INVALID_VALUE", "dryRun must be true or false");
  }

  if (input.accounts === undefined) {
    addSyncIssue(ctx, ["accounts"], "REQUIRED", "accounts is required");
  } else {
    checkEntries(input.accounts, "accounts", SYNC_ENTRY_FIELDS, ctx);
  }
  if (input.recentPayments !== undefined) {
    checkEntries(input.recentPayments, "recentPayments", PAYMENT_ENTRY_FIELDS, ctx);
  }
}

/** A list of objects, each with a non-empty externalId and only known keys. */
function checkEntries(
  list: unknown,
  name: "accounts" | "recentPayments",
  known: readonly string[],
  ctx: z.RefinementCtx
): void {
  if (!Array.isArray(list)) {
    addSyncIssue(ctx, [name], "INVALID_VALUE", `${name} must be a list of objects`);
    return;
  }
  list.forEach((entry: unknown, i: number) => {
    const path = [name, i];
    if (!isObject(entry)) {
      addSyncIssue(ctx, path, "INVALID_VALUE", `each entry in ${name} must be an object`);
      return;
    }
    checkUnknownKeys(entry, known, path, ctx);
    if (entry.externalId === undefined || entry.externalId === null) {
      addSyncIssue(ctx, [...path, "externalId"], "REQUIRED", "externalId is required");
    } else if (typeof entry.externalId !== "string" || entry.externalId.trim() === "") {
      addSyncIssue(
        ctx,
        [...path, "externalId"],
        "INVALID_VALUE",
        "externalId must be a non-empty string"
      );
    }
  });
}

/**
 * The shape of a `portfolios.sync` call, strict and without defaults: the top-level keys,
 * `missingAccounts`, and each entry of `accounts` and `recentPayments` being an object with a
 * non-empty `externalId` and no unknown key. A failure here fails the whole call. Entry values are not checked here: the sync checks
 * them one entry at a time, so a bad value rejects only its entry.
 */
export const portfolioSyncInputSchema = z.custom<PortfolioSyncInput>().superRefine(checkShape);
