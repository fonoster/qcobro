import cliui from "cliui";
import { Flags } from "@oclif/core";
import { AuthenticatedCommand } from "../../AuthenticatedCommand.js";
import { pageFooter, pagingFlags, periodFlags } from "../../commandFlags.js";

export default class List extends AuthenticatedCommand<typeof List> {
  static override readonly description = "list the payments dated in a period, newest first";
  static override readonly examples = [
    "<%= config.bin %> <%= command.id %> --from 2026-10-01 --to 2026-10-31",
    "<%= config.bin %> <%= command.id %> --from 2026-10-01 --to 2026-10-31 --no-has-gestion"
  ];
  static override readonly flags = {
    ...periodFlags,
    "has-gestion": Flags.boolean({
      description: "only payments with (or, with --no-has-gestion, without) a gestión",
      allowNo: true
    }),
    ...pagingFlags
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(List);
    const client = await this.createSdkClient();
    const page = await client.recovery.list({
      from: flags.from,
      to: flags.to,
      portfolioId: flags["portfolio-id"],
      hasGestion: flags["has-gestion"],
      limit: flags.limit,
      offset: flags.offset
    });

    const ui = cliui({ width: 140 });
    const row = (cells: string[]) =>
      ui.div(
        ...cells.map((text, i) => ({
          text,
          padding: [0, 0, 0, 0] as [number, number, number, number],
          width: [13, 22, 20, 14, undefined][i]
        }))
      );

    row(["DATE", "PAYMENT ID", "EXTERNAL ID", "AMOUNT", "GESTION"]);
    for (const r of page.items) {
      row([
        r.date,
        r.paymentId,
        r.externalId,
        // A console payment a client payment replaced is listed but not counted.
        r.counted ? String(r.amount) : `(${r.amount})`,
        r.context.lastTouch?.agentType ?? "-"
      ]);
    }

    this.log(ui.toString());
    this.log(pageFooter(flags.offset, page.items.length, page.total));
  }
}
