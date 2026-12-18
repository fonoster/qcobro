import { Flags } from "@oclif/core";
import { AuthenticatedCommand } from "../../AuthenticatedCommand.js";

export default class UpdateAccount extends AuthenticatedCommand<typeof UpdateAccount> {
  static override readonly description =
    "correct one account's name, phone or email by hand; the flags left out are unchanged";
  static override readonly examples = [
    "<%= config.bin %> <%= command.id %> --portfolio-id <id> --external-id PR-000123 --phone +18095550188"
  ];
  static override readonly flags = {
    "portfolio-id": Flags.string({ description: "the portfolio id", required: true }),
    "external-id": Flags.string({ description: "the account's externalId", required: true }),
    "full-name": Flags.string({ description: "the new name" }),
    phone: Flags.string({ description: "the new phone, with country code (E.164)" }),
    email: Flags.string({ description: "the new email" })
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(UpdateAccount);
    const client = await this.createSdkClient();
    const account = await client.portfolios.updateAccount({
      portfolioId: flags["portfolio-id"],
      externalId: flags["external-id"],
      fullName: flags["full-name"],
      phone: flags.phone,
      email: flags.email
    });
    this.log(`Updated ${account.externalId}.`);
  }
}
