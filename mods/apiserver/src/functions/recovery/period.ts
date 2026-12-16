import { dateOnly } from "./averageAssignedPrincipal.js";

/**
 * Payments of the caller's workspace, optionally one portfolio, dated from `from` to `to`, both
 * inclusive. A payment's date has no time or timezone, so calendar dates are compared as they are.
 */
export function paymentWhere(
  workspaceRef: string,
  { from, to, portfolioId }: { from: string; to: string; portfolioId?: string }
): Record<string, unknown> {
  return {
    portfolio: { workspaceRef },
    ...(portfolioId ? { portfolioId } : {}),
    date: { gte: dateOnly(from), lte: dateOnly(to) }
  };
}
