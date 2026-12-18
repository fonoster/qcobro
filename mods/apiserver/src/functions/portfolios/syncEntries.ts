import { z } from "zod";
import {
  normalizePhoneE164,
  SYNC_STATUSES,
  type LeavingStatus,
  type SyncStatus
} from "@qcobro/common";
import { codedError } from "../businessError.js";

/** The account columns an IN_PORTFOLIO entry writes, after its values are checked. */
export interface AccountValues {
  fullName: string;
  phone: string | null;
  email: string | null;
  preferredLanguage: string | null;
  bestTimeToCall: string | null;
  customerSegment: string | null;
  principalAmount: number | null;
  outstandingPrincipal: number | null;
  termsAmount: number | null;
  termsFrequency: string | null;
  termsLength: number | null;
  outstandingBalance: number;
  daysPastDue: number | null;
  missedInstallments: number | null;
  lastPaymentDate: Date | null;
  lastPaymentAmount: number | null;
  negotiationOptions: string | null;
}

/** Each optional entry field and the column it is stored in. */
export const OPTIONAL_FIELDS = {
  outstandingPrincipal: "outstandingPrincipal",
  phone: "phone",
  email: "email",
  preferredLanguage: "preferredLanguage",
  bestTimeToCall: "bestTimeToCall",
  customerSegment: "customerSegment",
  originalPrincipal: "principalAmount",
  installmentAmount: "termsAmount",
  installmentFrequency: "termsFrequency",
  totalInstallments: "termsLength",
  daysPastDue: "daysPastDue",
  missedInstallments: "missedInstallments",
  lastPaymentDate: "lastPaymentDate",
  lastPaymentAmount: "lastPaymentAmount",
  negotiationOptions: "negotiationOptions"
} as const satisfies Record<string, keyof AccountValues>;

type OptionalField = keyof typeof OPTIONAL_FIELDS;

export interface EntryError {
  field: string;
  code: "REQUIRED" | "INVALID_VALUE" | "DUPLICATE";
  message: string;
}

interface EntryBase {
  index: number;
  /** Trimmed. */
  externalId: string;
  /** The sent status when it is a known one, even on a rejected entry. */
  status: SyncStatus | null;
}

export type CheckedEntry =
  | (EntryBase & { kind: "rejected"; errors: EntryError[] })
  | (EntryBase & { kind: "in"; values: AccountValues; dropped: OptionalField[] })
  | (EntryBase & { kind: "leaving"; status: LeavingStatus });

const emailSchema = z.email();

const isAmount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : undefined);

/** A real calendar date written YYYY-MM-DD, as a UTC midnight. */
function toDate(v: unknown): Date | undefined {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v) ? date : undefined;
}

/**
 * Reads one optional value: null when absent, null or blank; undefined when it is not usable.
 */
function readOptional(field: OptionalField, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  switch (field) {
    case "outstandingPrincipal":
    case "originalPrincipal":
    case "installmentAmount":
    case "lastPaymentAmount":
      return isAmount(value) ? value : undefined;
    case "totalInstallments":
    case "daysPastDue":
    case "missedInstallments":
      return isCount(value) ? value : undefined;
    case "phone":
      return typeof value === "string"
        ? (normalizePhoneE164(value.trim()) ?? undefined)
        : undefined;
    case "email":
      return emailSchema.safeParse(text(value)).success ? text(value) : undefined;
    case "lastPaymentDate":
      return toDate(value);
    default:
      return text(value);
  }
}

const MESSAGES: Record<OptionalField | "fullName" | "outstandingBalance", string> = {
  fullName: "must be a non-empty string",
  outstandingBalance: "must be a number, 0 or more",
  outstandingPrincipal: "must be a number, 0 or more, or null",
  phone: "must be a phone number with its country code, e.g. +18095550123",
  email: "must be an email address",
  preferredLanguage: "must be a string",
  bestTimeToCall: "must be a string",
  customerSegment: "must be a string",
  originalPrincipal: "must be a number, 0 or more",
  installmentAmount: "must be a number, 0 or more",
  installmentFrequency: "must be a string",
  totalInstallments: "must be a whole number, 0 or more",
  daysPastDue: "must be a whole number, 0 or more",
  missedInstallments: "must be a whole number, 0 or more",
  lastPaymentDate: "must be a date written YYYY-MM-DD",
  lastPaymentAmount: "must be a number, 0 or more",
  negotiationOptions: "must be a string"
};

/** Fields whose value counts toward FIELD_UNUSABLE: sent (not null) and not usable. */
interface Usability {
  carried: number;
  unusable: number;
}

/**
 * Checks each entry's values on its own: a required value that is missing or not usable rejects
 * the entry, an optional one that is not usable is stored empty (VALUE_DROPPED), and every entry
 * with an externalId sent more than once is rejected (DUPLICATE). The values of a leaving entry
 * other than its status are neither checked nor kept.
 *
 * Fails the call with FIELD_UNUSABLE when one field is unusable in more than half of the entries
 * that carry it, and in at least 10: the file was most likely built wrong.
 */
export function checkSyncEntries(entries: Record<string, unknown>[]): CheckedEntry[] {
  const usability = new Map<string, Usability>();
  const count = (field: string, usable: boolean) => {
    const u = usability.get(field) ?? { carried: 0, unusable: 0 };
    u.carried++;
    if (!usable) u.unusable++;
    usability.set(field, u);
  };

  const ids = entries.map((entry) => (entry.externalId as string).trim());
  const seen = new Map<string, number>();
  for (const id of ids) seen.set(id, (seen.get(id) ?? 0) + 1);

  const checked = entries.map((entry, index): CheckedEntry => {
    const externalId = ids[index];
    const errors: EntryError[] = [];
    const sent = entry.status;
    const status = SYNC_STATUSES.includes(sent as SyncStatus) ? (sent as SyncStatus) : null;
    if (sent === undefined || sent === null) {
      errors.push({ field: "status", code: "REQUIRED", message: "status is required" });
    } else {
      count("status", status !== null);
      if (status === null) {
        errors.push({
          field: "status",
          code: "INVALID_VALUE",
          message: `status must be one of ${SYNC_STATUSES.join(", ")}`
        });
      }
    }
    if ((seen.get(externalId) ?? 0) > 1) {
      errors.push({
        field: "externalId",
        code: "DUPLICATE",
        message: `externalId "${externalId}" appears more than once`
      });
    }

    if (status !== null && status !== "IN_PORTFOLIO") {
      return errors.length > 0
        ? { index, externalId, status, kind: "rejected", errors }
        : { index, externalId, status, kind: "leaving" };
    }
    if (status === null) return { index, externalId, status, kind: "rejected", errors };

    const required = (field: "fullName" | "outstandingBalance", usable: boolean) => {
      const value = entry[field];
      if (value === undefined || value === null) {
        errors.push({ field, code: "REQUIRED", message: `${field} is required` });
        return;
      }
      count(field, usable);
      if (!usable)
        errors.push({ field, code: "INVALID_VALUE", message: `${field} ${MESSAGES[field]}` });
    };
    required("fullName", typeof entry.fullName === "string" && entry.fullName.trim() !== "");
    required("outstandingBalance", isAmount(entry.outstandingBalance));

    const values: Record<string, unknown> = {};
    const dropped: OptionalField[] = [];
    for (const field of Object.keys(OPTIONAL_FIELDS) as OptionalField[]) {
      const raw = entry[field];
      const value = readOptional(field, raw);
      if (raw !== undefined && raw !== null) count(field, value !== undefined);
      if (value !== undefined) {
        values[OPTIONAL_FIELDS[field]] = value;
      } else if (field === "outstandingPrincipal") {
        errors.push({
          field,
          code: "INVALID_VALUE",
          message: `${field} ${MESSAGES[field]}`
        });
      } else {
        values[OPTIONAL_FIELDS[field]] = null;
        dropped.push(field);
      }
    }
    if (!("outstandingPrincipal" in entry)) {
      errors.push({
        field: "outstandingPrincipal",
        code: "REQUIRED",
        message: "outstandingPrincipal is required: send null when it is not known"
      });
    }
    // A last payment is its date and its amount: one without the other is dropped.
    if ((values.lastPaymentDate === null) !== (values.lastPaymentAmount === null)) {
      const alone = values.lastPaymentDate === null ? "lastPaymentAmount" : "lastPaymentDate";
      values[OPTIONAL_FIELDS[alone]] = null;
      dropped.push(alone);
    }

    if (errors.length > 0) return { index, externalId, status, kind: "rejected", errors };
    return {
      index,
      externalId,
      status: "IN_PORTFOLIO",
      kind: "in",
      values: {
        ...(values as Omit<AccountValues, "fullName" | "outstandingBalance">),
        fullName: (entry.fullName as string).trim(),
        outstandingBalance: entry.outstandingBalance as number
      },
      dropped
    };
  });

  const unusable = [...usability].filter(([, u]) => u.unusable >= 10 && u.unusable > u.carried / 2);
  if (unusable.length > 0) {
    throw codedError(
      unusable.map(([field, u]) => ({
        field,
        code: "FIELD_UNUSABLE",
        message:
          `${field} is not usable in ${u.unusable} of the ${u.carried} entries that carry it` +
          (field in MESSAGES ? `: it ${MESSAGES[field as keyof typeof MESSAGES]}` : "")
      }))
    );
  }
  return checked;
}
