import {
  recoveryListInputSchema,
  withErrorHandlingAndValidation,
  type RecoveryListInput,
  type RecoveryListItem,
  type RecoveryReadClient,
  type WorkspaceSettingsClient
} from "@qcobro/common";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { readPayments } from "./payments.js";

/**
 * The payments dated in a period, newest first, with the account's id and name, whether each
 * counts and the gestiones behind it, computed when read. A copy of a payment another portfolio
 * of the client also holds is listed in each portfolio.
 */
export function createRecoveryList(
  client: RecoveryReadClient & WorkspaceSettingsClient,
  workspaceRef: string
) {
  const getSettings = createGetWorkspaceSettings(client);

  const fn = async (
    input: RecoveryListInput
  ): Promise<{ items: RecoveryListItem[]; total: number }> => {
    const settings = await getSettings(workspaceRef);
    const payments = (await readPayments(client, workspaceRef, input, settings.timezone))
      .filter((p) => input.hasGestion === undefined || p.context.hasGestion === input.hasGestion)
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.createdAt.getTime() - a.createdAt.getTime() ||
          a.id.localeCompare(b.id)
      );
    const items = payments.slice(input.offset, input.offset + input.limit).map((p) => ({
      id: p.id,
      portfolioId: p.portfolioId,
      portfolioAccountId: p.portfolioAccountId,
      externalId: p.externalId,
      fullName: p.fullName,
      paymentId: p.paymentId,
      date: p.date,
      amount: p.amount,
      source: p.source,
      counted: p.counted,
      context: p.context
    }));
    return { items, total: payments.length };
  };

  return withErrorHandlingAndValidation(fn, recoveryListInputSchema);
}
