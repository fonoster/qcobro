import { Flags } from "@oclif/core";
import type { PortfolioSyncInput, PortfolioSyncResult, SyncAccountsInput } from "@qcobro/common";
import { ValidationError } from "@qcobro/sdk";
import { AuthenticatedCommand } from "../../AuthenticatedCommand.js";
import { readJsonFile } from "../../readJsonFile.js";

/** Saved, but with rejected entries or a warning a script must not miss. */
const EXIT_PARTIAL = 3;
const PARTIAL_WARNINGS = new Set(["VALUE_DROPPED", "LARGE_REMOVAL"]);

/** One counter per field, `phone 1, email 2`, skipping zeros. */
const nonZero = (counts: Record<string, number>) =>
  Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([key, n]) => `${key} ${n}`);

/**
 * `accounts[17] PR-000131 phone`: index, externalId, the paymentId of a payment and the field,
 * never a name or a phone.
 */
const entryRef = (e: {
  list: string;
  index: number;
  externalId: string;
  paymentId?: string;
  field?: string;
}) => [`${e.list}[${e.index}]`, e.externalId, e.paymentId, e.field].filter(Boolean).join(" ");

/** The lines `portfolios:sync --missing-accounts` prints for a result; `payments` when sent. */
function describeResult(result: PortfolioSyncResult, payments: boolean): string[] {
  const a = result.accounts;
  const counts = [`${a.created} created`, `${a.updated} updated`, `${a.returned} returned`];
  if (a.corrected) counts.push(`${a.corrected} corrected`);
  if (a.unchanged) counts.push(`${a.unchanged} unchanged`);
  if (a.notFound) counts.push(`${a.notFound} not found`);
  const l = a.left;
  const left =
    l.CAUGHT_UP + l.PAID_OFF + l.WRITTEN_OFF + l.OTHER + l.UNKNOWN > 0
      ? ` Left: ${l.CAUGHT_UP} caught up, ${l.PAID_OFF} paid off, ${l.WRITTEN_OFF} written off, ${l.OTHER} other, ${l.UNKNOWN} unknown.`
      : "";
  // With REMOVE every account not listed left as UNKNOWN; with KEEP they are still in.
  const notListed =
    a.notListed > 0 && a.notListed !== l.UNKNOWN ? ` Not listed: ${a.notListed}.` : "";

  const lines = result.dryRun ? ["Dry run: nothing was saved."] : [];
  lines.push(`Accounts: ${counts.join(", ")}.${left} Active: ${a.inPortfolio}.${notListed}`);
  const cleared = nonZero(a.cleared);
  if (cleared.length > 0) lines.push(`Emptied: ${cleared.join(", ")}.`);
  if (payments) {
    const p = result.recentPayments;
    const i = p.ignored;
    lines.push(
      `Payments: ${p.created} created, ${p.updated} updated, ${p.voided} voided, ${p.unchanged} unchanged.` +
        ` Ignored: ${i.UNKNOWN_ACCOUNT} unknown account, ${i.OUTSIDE_STAY} outside its stay, ${i.TOO_OLD} too old, ${i.VOIDED} voided.`
    );
  }
  for (const w of result.warnings) {
    const refs = w.entries.map(entryRef).join(", ");
    lines.push(`Warning ${w.code} (${w.count})${refs ? `: ${refs}` : ""}.`);
  }
  if (result.rejected.length > 0) {
    const refs = result.rejected.flatMap((r) =>
      r.errors.map((e) => `${entryRef({ ...r, field: e.field })} ${e.code}`)
    );
    lines.push(`Rejected (${result.rejected.length}): ${refs.join(", ")}.`);
  }
  return lines;
}

export default class Sync extends AuthenticatedCommand<typeof Sync> {
  static override readonly description = `synchronize a portfolio from a JSON file

With --missing-accounts, the file holds one entry per account with its status, sent to
portfolios.sync, and --payments adds the payments of the last 30 days. Exit codes: 0 everything
was saved; 1 the call failed and nothing was saved; 3 saved, with rejected entries or a
VALUE_DROPPED or LARGE_REMOVAL warning.

Without it, the file holds account rows, merged with --mode, and --exits records accounts that left.`;
  static override readonly examples = [
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts REMOVE --file accounts.json",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts REMOVE --file accounts.json --payments payments.json",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts KEEP --file accounts.json --dry-run --json",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --file rows.json --mode APPEND_ONLY",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --file rows.json --exits exits.json --mode REPLACE"
  ];
  static override readonly flags = {
    "portfolio-id": Flags.string({ description: "the portfolio id", required: true }),
    "missing-accounts": Flags.string({
      description:
        "send the file to portfolios.sync; what happens to the accounts in the portfolio the file doesn't name: REMOVE takes them out, KEEP leaves them",
      options: ["REMOVE", "KEEP"]
    }),
    file: Flags.string({
      description:
        "path to a JSON file: an array of account entries with --missing-accounts, of account rows without it"
    }),
    payments: Flags.string({
      description:
        "with --missing-accounts: path to a JSON file, an array of { externalId, paymentId, date, amount } or { externalId, paymentId, voided: true }"
    }),
    "dry-run": Flags.boolean({
      description: "with --missing-accounts: check and count, save nothing"
    }),
    json: Flags.boolean({ description: "with --missing-accounts: print the raw result" }),
    exits: Flags.string({
      description:
        "path to a JSON file containing an array of { externalId, reason, missedInstallments, termsAmount } (the last two only for CAUGHT_UP and PAID_OFF)"
    }),
    mode: Flags.string({
      description: "merge strategy, without --missing-accounts (default APPEND_ONLY)",
      options: ["APPEND_ONLY", "UPDATE_EXISTING", "REPLACE"]
    })
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(Sync);
    if (flags["missing-accounts"]) return this.sync(flags);
    if (flags.payments !== undefined) {
      this.error("--payments needs --missing-accounts", { exit: 1 });
    }

    const mode = flags.mode ?? "APPEND_ONLY";
    if (!flags.file && !flags.exits) {
      this.error("pass --file, --exits or both", { exit: 1 });
    }
    if (!flags.file && mode === "REPLACE") {
      this.error(
        "--file is required in REPLACE mode (an empty batch would archive every account)",
        { exit: 1 }
      );
    }

    const rows = flags.file ? this.readInput(flags.file) : [];
    const exits = flags.exits ? this.readInput(flags.exits) : undefined;

    const client = await this.createSdkClient();
    const result = await client.portfolios.syncAccounts({
      portfolioId: flags["portfolio-id"],
      mode: mode as SyncAccountsInput["mode"],
      rows: rows as SyncAccountsInput["rows"],
      ...(exits === undefined ? {} : { exits: exits as SyncAccountsInput["exits"] })
    });

    this.log(
      `Synced: ${result.created} created, ${result.updated} updated, ${result.archived} archived (total ${result.total}).`
    );

    const { partial, caughtUp, paidOff, amount } = result.recoveries;
    if (partial + caughtUp + paidOff > 0) {
      this.log(
        `Recovered: ${partial} partial, ${caughtUp} caught up, ${paidOff} paid off (amount ${amount}).`
      );
    }

    const byReason = result.exitsByReason;
    const extra = byReason.classified + byReason.skipped > 0;
    const exitCounts = [
      byReason.CAUGHT_UP,
      byReason.PAID_OFF,
      byReason.WRITTEN_OFF,
      byReason.OTHER,
      byReason.UNKNOWN
    ];
    if (extra || exitCounts.some((n) => n > 0)) {
      this.log(
        `Exits: ${byReason.CAUGHT_UP} caught up, ${byReason.PAID_OFF} paid off, ${byReason.WRITTEN_OFF} written off, ${byReason.OTHER} other, ${byReason.UNKNOWN} unknown` +
          (extra ? `, ${byReason.classified} classified, ${byReason.skipped} skipped` : "") +
          "."
      );
    }
  }

  /** `portfolios.sync`: the whole portfolio, one entry per account with its status. */
  private async sync(flags: {
    "portfolio-id": string;
    "missing-accounts"?: string;
    file?: string;
    payments?: string;
    exits?: string;
    mode?: string;
    "dry-run": boolean;
    json: boolean;
  }): Promise<void> {
    if (flags.mode !== undefined || flags.exits !== undefined) {
      this.error("--missing-accounts can't be used with --mode or --exits", { exit: 1 });
    }
    if (!flags.file) this.error("--missing-accounts needs --file", { exit: 1 });

    const accounts = this.readInput(flags.file) as PortfolioSyncInput["accounts"];
    const recentPayments = flags.payments
      ? (this.readInput(flags.payments) as PortfolioSyncInput["recentPayments"])
      : undefined;
    const client = await this.createSdkClient();

    let result: PortfolioSyncResult;
    try {
      result = await client.portfolios.sync({
        portfolioId: flags["portfolio-id"],
        missingAccounts: flags["missing-accounts"] as PortfolioSyncInput["missingAccounts"],
        accounts,
        ...(recentPayments === undefined ? {} : { recentPayments }),
        ...(flags["dry-run"] ? { dryRun: true } : {})
      });
    } catch (err) {
      const message =
        err instanceof ValidationError
          ? err.fieldErrors.map((f) => `${f.field} ${f.code}: ${f.message}`).join("\n")
          : (err as Error).message;
      return this.error(message, { exit: 1 });
    }

    const lines = flags.json
      ? [JSON.stringify(result, null, 2)]
      : describeResult(result, recentPayments !== undefined);
    for (const line of lines) this.log(line);

    const partial =
      result.rejected.length > 0 || result.warnings.some((w) => PARTIAL_WARNINGS.has(w.code));
    if (partial) this.exit(EXIT_PARTIAL);
  }

  private readInput(path: string): unknown {
    try {
      return readJsonFile(path);
    } catch (err) {
      return this.error((err as Error).message, { exit: 1 });
    }
  }
}
