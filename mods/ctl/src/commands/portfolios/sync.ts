import { Flags } from "@oclif/core";
import type { PortfolioSyncInput, PortfolioSyncResult } from "@qcobro/common";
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

/** The lines `portfolios:sync` prints for a result; `payments` when sent. */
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

The file holds one entry per account with its status, sent to portfolios.sync, and --payments
adds the payments of the last 30 days. --missing-accounts is required: REMOVE takes out the
accounts the file doesn't name, KEEP leaves them. "updated" counts the accounts whose stored values
changed; an entry identical to what is stored counts as "unchanged". Exit codes: 0 everything was
saved; 1 the call failed and nothing was saved; 3 saved, with rejected entries or a VALUE_DROPPED
or LARGE_REMOVAL warning.`;
  static override readonly examples = [
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts REMOVE --file accounts.json",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts REMOVE --file accounts.json --payments payments.json",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --missing-accounts KEEP --file accounts.json --dry-run --json"
  ];
  static override readonly flags = {
    "portfolio-id": Flags.string({ description: "the portfolio id", required: true }),
    "missing-accounts": Flags.string({
      description:
        "required; what happens to the accounts in the portfolio the file doesn't name: REMOVE takes them out, KEEP leaves them",
      options: ["REMOVE", "KEEP"]
    }),
    file: Flags.string({
      description:
        "path to a JSON file: an array of account entries, one per account with its status"
    }),
    payments: Flags.string({
      description:
        "path to a JSON file: an array of { externalId, paymentId, date, amount } or { externalId, paymentId, voided: true }"
    }),
    "dry-run": Flags.boolean({
      description: "check and count, save nothing"
    }),
    json: Flags.boolean({ description: "print the raw result" })
  };

  /** `portfolios.sync`: the whole portfolio, one entry per account with its status. */
  public async run(): Promise<void> {
    const { flags } = await this.parse(Sync);
    // Checked here rather than with `required: true`, so a missing flag exits 1 like every other
    // failed call instead of oclif's 2.
    const missingAccounts = flags["missing-accounts"];
    if (!missingAccounts) {
      this.error("pass --missing-accounts REMOVE or KEEP", { exit: 1 });
    }
    if (!flags.file) this.error("pass --file", { exit: 1 });

    const accounts = this.readInput(flags.file) as PortfolioSyncInput["accounts"];
    const recentPayments = flags.payments
      ? (this.readInput(flags.payments) as PortfolioSyncInput["recentPayments"])
      : undefined;
    const client = await this.createSdkClient();

    let result: PortfolioSyncResult;
    try {
      result = await client.portfolios.sync({
        portfolioId: flags["portfolio-id"],
        missingAccounts: missingAccounts as PortfolioSyncInput["missingAccounts"],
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
