import {
  recoveryBreakdownInputSchema,
  withErrorHandlingAndValidation,
  type RecoveryBreakdown,
  type RecoveryBreakdownInput,
  type RecoveryBreakdownRow,
  type RecoveryReadClient,
  type WorkspaceSettingsClient
} from "@qcobro/common";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { countedPayments, readPayments, type ReadPayment } from "./payments.js";

function daysBucket(days: number | null): string {
  const d = days ?? 0;
  if (d <= 1) return "0-1";
  if (d <= 3) return "2-3";
  if (d <= 7) return "4-7";
  return "8+";
}

/** The row a payment con gestión adds to, from the gestión behind it. */
function keyOf(
  by: RecoveryBreakdownInput["by"],
  p: ReadPayment
): { key: string; name: string | null } {
  const touch = p.keyTouch!;
  switch (by) {
    case "CAMPAIGN":
      return touch.campaignId
        ? { key: touch.campaignId, name: touch.campaign?.name ?? null }
        : { key: "NONE", name: null };
    case "CHANNEL":
      return { key: touch.agentType, name: null };
    case "OUTCOME":
      return { key: touch.outcome ?? touch.path ?? "NONE", name: null };
    case "DAYS_SINCE_TOUCH":
      return { key: daysBucket(p.context.daysSinceLastTouch), name: null };
  }
}

/**
 * Recuperado for a period broken down by campaign, channel, outcome or days since the last
 * gestión. Same base as `recovered`: the counted payments con gestión, each once. A payment adds
 * to the keys of the last counting gestión or, when only a kept promise counts, of the gestión
 * that recorded it; a gestión from another portfolio shows its own campaign. Every dimension adds
 * up to `recovered`.
 */
export function createRecoveryBreakdown(
  client: RecoveryReadClient & WorkspaceSettingsClient,
  workspaceRef: string
) {
  const getSettings = createGetWorkspaceSettings(client);

  const fn = async (input: RecoveryBreakdownInput): Promise<RecoveryBreakdown> => {
    const settings = await getSettings(workspaceRef);
    const payments = await readPayments(client, workspaceRef, input, settings.timezone);
    const withGestion = countedPayments(payments, input.portfolioId).filter(
      (p) => p.context.hasGestion
    );

    const totals = new Map<string, RecoveryBreakdownRow>();
    for (const p of withGestion) {
      const { key, name } = keyOf(input.by, p);
      const row = totals.get(key) ?? { key, name, amount: 0, count: 0 };
      row.amount += p.amount;
      row.count++;
      totals.set(key, row);
    }
    return {
      additive: true,
      rows: [...totals.values()].sort((a, b) => b.amount - a.amount)
    };
  };

  return withErrorHandlingAndValidation(fn, recoveryBreakdownInputSchema);
}
