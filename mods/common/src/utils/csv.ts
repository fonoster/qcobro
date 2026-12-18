import { SYNC_STATUSES, type AccountEntry, type SyncStatus } from "../schemas/portfolioSync.js";

/** A problem that keeps a CSV from being sent: found in the browser, before any call. */
export type CsvErrorCode =
  | "EMPTY_FILE"
  | "MISSING_LOAN_ID"
  | "UNKNOWN_COLUMN"
  | "DUPLICATE_COLUMN"
  | "EMPTY_LOAN_ID"
  | "INVALID_STATUS"
  | "NOT_A_NUMBER"
  | "NOT_INTEGER"
  | "NOT_A_DATE";

export interface CsvError {
  code: CsvErrorCode;
  /** The row in the file, the header being row 1. */
  row?: number;
  /** The header, lowercased. */
  column?: string;
  /** The cell as written. */
  value?: string;
}

type Kind = "text" | "money" | "count" | "date";

/** Each `portfolios.sync` field, its kind, and the headers that carry it (new name first). */
const FIELDS: Record<string, { kind: Kind; headers: string[] }> = {
  externalId: { kind: "text", headers: ["loan_id"] },
  status: { kind: "text", headers: ["status"] },
  fullName: { kind: "text", headers: ["full_name"] },
  outstandingBalance: { kind: "money", headers: ["outstanding_balance"] },
  outstandingPrincipal: { kind: "money", headers: ["outstanding_principal"] },
  phone: { kind: "text", headers: ["phone_number"] },
  email: { kind: "text", headers: ["email"] },
  preferredLanguage: { kind: "text", headers: ["preferred_language"] },
  bestTimeToCall: { kind: "text", headers: ["best_time_to_call"] },
  customerSegment: { kind: "text", headers: ["customer_segment"] },
  originalPrincipal: { kind: "money", headers: ["original_principal", "principal_amount"] },
  installmentAmount: { kind: "money", headers: ["installment_amount", "terms_amount"] },
  installmentFrequency: { kind: "text", headers: ["installment_frequency", "terms_frequency"] },
  totalInstallments: { kind: "count", headers: ["total_installments", "terms_length"] },
  daysPastDue: { kind: "count", headers: ["days_past_due"] },
  missedInstallments: { kind: "count", headers: ["missed_installments"] },
  lastPaymentDate: { kind: "date", headers: ["last_payment_date"] },
  lastPaymentAmount: { kind: "money", headers: ["last_payment_amount"] },
  negotiationOptions: { kind: "text", headers: ["negotiation_options"] }
};

const FIELD_OF_HEADER = new Map(
  Object.entries(FIELDS).flatMap(([field, { headers }]) => headers.map((h) => [h, field] as const))
);

/** `1500.50`, `1,500.50`, `-100`. */
const MONEY = /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;

function readNumber(cell: string): number | undefined {
  return MONEY.test(cell) ? Number(cell.replace(/,/g, "")) : undefined;
}

function isDate(cell: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cell)) return false;
  const date = new Date(`${cell}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === cell;
}

export interface ParsedCsv {
  /**
   * One entry per data row. An IN_PORTFOLIO row whose `full_name` or `outstanding_balance` is
   * empty leaves that key out: the server rejects the entry and lists it.
   */
  accounts: AccountEntry[];
  /** The file row of each entry in `accounts`, the header being row 1. */
  rows: number[];
  errors: CsvError[];
  /** Each field the file carries, by the header it used: server errors name it back. */
  columns: Partial<Record<string, string>>;
}

/**
 * Reads a CSV of accounts into `portfolios.sync` entries. A file error (an unknown or repeated
 * header, a missing `loan_id` header or cell, an unknown `status`, a number or date its column
 * can't hold) is reported and blocks the file; values the server checks are passed through.
 */
export function parseCsv(text: string): ParsedCsv {
  const lines = text.split(/\r?\n/);
  const header = splitCsvLine(lines[0] ?? "").map((h) => h.toLowerCase().replace(/^"|"$/g, ""));
  const data = lines
    .map((line, i) => ({ line, row: i + 1 }))
    .slice(1)
    .filter(({ line }) => line.trim() !== "");

  if (data.length === 0) {
    return { accounts: [], rows: [], errors: [{ code: "EMPTY_FILE" }], columns: {} };
  }

  const errors: CsvError[] = [];
  const columns: Partial<Record<string, string>> = {};
  const fieldAt: (string | undefined)[] = [];
  header.forEach((name, i) => {
    const field = FIELD_OF_HEADER.get(name);
    if (!field) return errors.push({ code: "UNKNOWN_COLUMN", column: name });
    if (columns[field]) return errors.push({ code: "DUPLICATE_COLUMN", column: name });
    columns[field] = name;
    fieldAt[i] = field;
  });
  if (!columns.externalId) errors.push({ code: "MISSING_LOAN_ID", column: "loan_id" });
  if (errors.length > 0) return { accounts: [], rows: [], errors, columns };

  const accounts: AccountEntry[] = [];
  const rows: number[] = [];
  for (const { line, row } of data) {
    const cells = splitCsvLine(line);
    const entry: Record<string, unknown> = {};
    fieldAt.forEach((field, i) => {
      if (!field) return;
      const cell = (cells[i] ?? "").trim();
      const column = header[i];
      const fail = (code: CsvErrorCode) => errors.push({ code, row, column, value: cell });
      if (cell === "") {
        entry[field] = null;
        return;
      }
      switch (FIELDS[field].kind) {
        case "money": {
          const n = readNumber(cell);
          if (n === undefined) return fail("NOT_A_NUMBER");
          entry[field] = n;
          return;
        }
        case "count": {
          const n = readNumber(cell);
          if (n === undefined) return fail("NOT_A_NUMBER");
          if (!Number.isInteger(n)) return fail("NOT_INTEGER");
          entry[field] = n;
          return;
        }
        case "date":
          if (!isDate(cell)) return fail("NOT_A_DATE");
          entry[field] = cell;
          return;
        default:
          entry[field] = cell;
      }
    });

    const externalId = entry.externalId as string | null;
    if (!externalId) {
      errors.push({ code: "EMPTY_LOAN_ID", row, column: columns.externalId });
      continue;
    }
    const status = (entry.status ?? "IN_PORTFOLIO") as string;
    if (!SYNC_STATUSES.includes(status as SyncStatus)) {
      errors.push({ code: "INVALID_STATUS", row, column: columns.status, value: status });
      continue;
    }
    rows.push(row);
    if (status !== "IN_PORTFOLIO") {
      accounts.push({ externalId, status } as AccountEntry);
      continue;
    }
    // A required value left empty is left out, so the server names it as missing.
    if (entry.fullName === null) delete entry.fullName;
    if (entry.outstandingBalance === null) delete entry.outstandingBalance;
    accounts.push({
      ...entry,
      externalId,
      status,
      outstandingPrincipal: entry.outstandingPrincipal ?? null
    } as AccountEntry);
  }
  return errors.length > 0
    ? { accounts: [], rows: [], errors, columns }
    : { accounts, rows, errors, columns };
}

/** The CSV header for a `portfolios.sync` field: the one the file used, else its current name. */
export function csvColumn(field: string, columns: ParsedCsv["columns"]): string {
  return columns[field] ?? FIELDS[field]?.headers[0] ?? field;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}
