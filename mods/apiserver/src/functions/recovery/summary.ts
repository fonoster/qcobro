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
import { dateOnly, periodPrincipal } from "./averageAssignedPrincipal.js";
import { countedPayments, readPayments } from "./payments.js";

/**
 * Recuperado for a period: the payments the client sent dated in it, split by whether each is
 * con gestión (see `readPayments`), plus how many exits are still waiting for a reason. Across
 * portfolios, a payment several portfolios of one client hold counts once. For one portfolio,
 * also its average assigned principal, the active accounts that don't have one, and its
 * collection rate: the counted payments dated on the period's known days, with and without
 * gestión, over that average.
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
    return { ...periodPrincipal(days, dateOnly(from), end), accountsWithoutPrincipal };
  }

  const fn = async (input: RecoverySummaryInput): Promise<RecoverySummary> => {
    const settings = await getSettings(workspaceRef);
    const [payments, pendingExits, principalFigures] = await Promise.all([
      readPayments(client, workspaceRef, input, settings.timezone),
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
        : null
    ]);

    const result: RecoverySummary = {
      recovered: 0,
      count: 0,
      withoutGestion: 0,
      withoutGestionCount: 0,
      pendingExits,
      currency: settings.currency,
      averageAssignedPrincipal: principalFigures?.average ?? null,
      accountsWithoutPrincipal: principalFigures?.accountsWithoutPrincipal ?? null,
      collectionRate: null,
      knownDays: principalFigures?.knownDays.size ?? null,
      periodDays: principalFigures?.periodDays ?? null
    };
    let collectedOnKnownDays = 0;
    for (const payment of countedPayments(payments, input.portfolioId)) {
      if (principalFigures?.knownDays.has(payment.date)) collectedOnKnownDays += payment.amount;
      if (payment.context.hasGestion) {
        result.recovered += payment.amount;
        result.count++;
      } else {
        result.withoutGestion += payment.amount;
        result.withoutGestionCount++;
      }
    }
    if (result.averageAssignedPrincipal) {
      result.collectionRate = collectedOnKnownDays / result.averageAssignedPrincipal;
    }
    return result;
  };

  return withErrorHandlingAndValidation(fn, recoverySummaryInputSchema);
}
