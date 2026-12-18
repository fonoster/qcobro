import { localDateString, type SyncAccountsTx } from "@qcobro/common";

/**
 * Locks the portfolio row for the rest of the transaction. Every call that writes a portfolio's
 * accounts or exits (syncAccounts, portfolios.sync, classifyExits) takes it, so they can't race.
 */
export async function lockPortfolio(
  tx: Pick<SyncAccountsTx, "$queryRaw">,
  portfolioId: string
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM portfolios WHERE id = ${portfolioId} FOR UPDATE`;
}

/**
 * Writes the portfolio's `accountCount` and `totalOutstandingBalance` from its active accounts,
 * `lastSyncedAt` when `stampSynced`, and the outstanding principal for the workspace-local day.
 * Returns the number of active accounts.
 */
export async function recordPortfolioTotals(
  tx: SyncAccountsTx,
  portfolioId: string,
  now: Date,
  timezone: string,
  stampSynced: boolean
): Promise<number> {
  const [total, totals] = await Promise.all([
    tx.portfolioAccount.count({ where: { portfolioId, archivedAt: null } }),
    tx.portfolioAccount.aggregate({
      where: { portfolioId, archivedAt: null },
      _sum: { outstandingBalance: true, outstandingPrincipal: true },
      _count: { outstandingPrincipal: true }
    })
  ]);

  await tx.portfolio.update({
    where: { id: portfolioId },
    data: {
      accountCount: total,
      totalOutstandingBalance: totals._sum.outstandingBalance ?? 0,
      ...(stampSynced ? { lastSyncedAt: now } : {})
    }
  });

  // `_sum` skips nulls, so the total is known only when every active account has a value.
  const assignedPrincipal =
    totals._count.outstandingPrincipal === total ? (totals._sum.outstandingPrincipal ?? 0) : null;
  const day = new Date(`${localDateString(now, timezone)}T00:00:00Z`);
  await tx.portfolioDailyPrincipal.upsert({
    where: { portfolioId_day: { portfolioId, day } },
    create: { portfolioId, day, assignedPrincipal },
    update: { assignedPrincipal }
  });
  return total;
}
