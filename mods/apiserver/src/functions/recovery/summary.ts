import {
  localDateString,
  recoverySummaryInputSchema,
  withErrorHandlingAndValidation,
  type RecoveryReadClient,
  type RecoverySummary,
  type RecoverySummaryInput,
  type WorkspaceSettingsClient
} from "@qcobro/common";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { averageAssignedPrincipal, dateOnly } from "./averageAssignedPrincipal.js";
import { paymentWhere } from "./period.js";

/**
 * Recuperado for a period: the payments dated in it, split by whether the account had a gestión
 * in the 7 days before, plus how many exits are still waiting for a reason. For one portfolio,
 * also its average assigned principal and the active accounts that don't have one.
 */
export function createRecoverySummary(
  client: RecoveryReadClient & WorkspaceSettingsClient,
  workspaceRef: string
) {
  const getSettings = createGetWorkspaceSettings(client);

  async function principal(portfolioId: string, from: string, to: string, timezone: string) {
    const today = localDateString(new Date(), timezone);
    const end = dateOnly(to < today ? to : today);
    const scope = { portfolioId, portfolio: { workspaceRef } };
    const [days, accountsWithoutPrincipal] = await Promise.all([
      client.portfolioDailyPrincipal.findMany({
        where: { ...scope, day: { lte: end } },
        select: { day: true, assignedPrincipal: true },
        orderBy: { day: "asc" }
      }),
      client.portfolioAccount.count({
        where: { ...scope, archivedAt: null, outstandingPrincipal: null }
      })
    ]);
    return {
      averageAssignedPrincipal: averageAssignedPrincipal(days, dateOnly(from), end),
      accountsWithoutPrincipal
    };
  }

  const fn = async (input: RecoverySummaryInput): Promise<RecoverySummary> => {
    const settings = await getSettings(workspaceRef);
    const [rows, pendingExits, principalFigures] = await Promise.all([
      client.payment.findMany({
        where: paymentWhere(workspaceRef, input),
        select: { amount: true, hasGestion: true }
      }),
      client.accountExit.count({
        where: {
          reason: "UNKNOWN",
          reenteredAt: null,
          ...(input.portfolioId ? { portfolioId: input.portfolioId } : {}),
          portfolioAccount: { portfolio: { workspaceRef } }
        }
      }),
      input.portfolioId
        ? principal(input.portfolioId, input.from, input.to, settings.timezone)
        : { averageAssignedPrincipal: null, accountsWithoutPrincipal: null }
    ]);

    const result: RecoverySummary = {
      recovered: 0,
      count: 0,
      withoutGestion: 0,
      withoutGestionCount: 0,
      pendingExits,
      currency: settings.currency,
      ...principalFigures
    };
    for (const row of rows as { amount: number; hasGestion: boolean }[]) {
      if (row.hasGestion) {
        result.recovered += row.amount;
        result.count++;
      } else {
        result.withoutGestion += row.amount;
        result.withoutGestionCount++;
      }
    }
    return result;
  };

  return withErrorHandlingAndValidation(fn, recoverySummaryInputSchema);
}
