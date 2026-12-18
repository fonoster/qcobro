import type { Client } from "@qcobro/sdk";
import type { UpdateAccountInput } from "@qcobro/common";
import { runTool } from "./toolResult.js";

/** Corrects one account's name, phone or email by hand; an omitted field is unchanged. */
export function createPortfoliosUpdateAccount(client: Client) {
  return (params: UpdateAccountInput) => runTool(() => client.portfolios.updateAccount(params));
}
