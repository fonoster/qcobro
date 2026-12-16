import { Flags } from "@oclif/core";
import type { SyncAccountsInput } from "@qcobro/common";
import { AuthenticatedCommand } from "../../AuthenticatedCommand.js";
import { readJsonFile } from "../../readJsonFile.js";

export default class Sync extends AuthenticatedCommand<typeof Sync> {
  static override readonly description =
    "synchronize a batch of account rows into a portfolio, from a JSON file";
  static override readonly examples = [
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --file rows.json --mode APPEND_ONLY",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --file rows.json --exits exits.json --mode REPLACE",
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --payments payments.json --mode UPDATE_EXISTING"
  ];
  static override readonly flags = {
    "portfolio-id": Flags.string({ description: "the portfolio id", required: true }),
    file: Flags.string({
      description: "path to a JSON file containing an array of account rows"
    }),
    exits: Flags.string({
      description:
        "path to a JSON file containing an array of { externalId, reason, missedInstallments, termsAmount } (the last two only for CAUGHT_UP and PAID_OFF)"
    }),
    payments: Flags.string({
      description:
        "path to a JSON file containing an array of { paymentId, externalId, date, amount } (date as YYYY-MM-DD; amount 0 removes the payment)"
    }),
    mode: Flags.string({
      description: "merge strategy",
      options: ["APPEND_ONLY", "UPDATE_EXISTING", "REPLACE"],
      default: "APPEND_ONLY"
    })
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(Sync);

    if (!flags.file && !flags.exits && !flags.payments) {
      this.error("pass at least one of --file, --exits and --payments", { exit: 1 });
    }
    if (!flags.file && flags.mode === "REPLACE") {
      this.error(
        "--file is required in REPLACE mode (an empty batch would archive every account)",
        { exit: 1 }
      );
    }

    const rows = flags.file ? this.readInput(flags.file) : [];
    const exits = flags.exits ? this.readInput(flags.exits) : undefined;
    const payments = flags.payments ? this.readInput(flags.payments) : undefined;

    const client = await this.createSdkClient();
    const result = await client.portfolios.syncAccounts({
      portfolioId: flags["portfolio-id"],
      mode: flags.mode as SyncAccountsInput["mode"],
      rows: rows as SyncAccountsInput["rows"],
      ...(exits === undefined ? {} : { exits: exits as SyncAccountsInput["exits"] }),
      ...(payments === undefined ? {} : { payments: payments as SyncAccountsInput["payments"] })
    });

    this.log(
      `Synced: ${result.created} created, ${result.updated} updated, ${result.archived} archived (total ${result.total}).`
    );

    if (flags.payments) {
      const { created, updated, removed, unchanged, amount, unknownAccounts, inOtherPortfolio } =
        result.payments;
      this.log(
        `Payments: ${created} created, ${updated} updated, ${removed} removed, ${unchanged} unchanged (amount ${amount}).`
      );
      if (unknownAccounts.length > 0) {
        const noun = unknownAccounts.length === 1 ? "account" : "accounts";
        this.log(
          `Skipped payments of ${unknownAccounts.length} unknown ${noun}: ${unknownAccounts.join(", ")}.`
        );
      }
      if (inOtherPortfolio.length > 0) {
        const noun = inOtherPortfolio.length === 1 ? "payment" : "payments";
        const ids = inOtherPortfolio.map((p) => p.paymentId).join(", ");
        this.log(
          `Skipped ${inOtherPortfolio.length} ${noun} already in another portfolio: ${ids}.`
        );
      }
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

  private readInput(path: string): unknown {
    try {
      return readJsonFile(path);
    } catch (err) {
      return this.error((err as Error).message, { exit: 1 });
    }
  }
}
