import type { AccountExitRecord, ExitEntryInput, RecoveryTx } from "@qcobro/common";

/**
 * Gives an open UNKNOWN exit its reason. CAUGHT_UP and PAID_OFF turn MET the promises that exit
 * expired (not those of an earlier episode). No reason records money: Recuperado comes only from
 * the payments the client sends, and the exit keeps the account's stored values.
 *
 * Returns how many promises became MET, or `false` when the exit was no longer an open UNKNOWN
 * one (someone classified it first); the caller decides whether that is an error.
 */
export async function classifyOpenExit(
  tx: RecoveryTx,
  exit: AccountExitRecord,
  entry: ExitEntryInput,
  now: Date
): Promise<{ promisesMet: number } | false> {
  const { count } = await tx.accountExit.updateMany({
    where: { id: exit.id, reason: "UNKNOWN", reenteredAt: null },
    data: { reason: entry.reason, classifiedAt: now }
  });
  if (count !== 1) return false;
  if (entry.reason !== "CAUGHT_UP" && entry.reason !== "PAID_OFF") return { promisesMet: 0 };

  const met = await tx.paymentPromise.updateMany({
    where: { expiredByExitId: exit.id, status: "EXPIRED" },
    data: { status: "MET" }
  });
  return { promisesMet: met.count };
}
