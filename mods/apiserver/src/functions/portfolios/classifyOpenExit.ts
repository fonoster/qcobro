import type { AccountExitRecord, ExitReasonInput, RecoveryTx } from "@qcobro/common";

/**
 * Gives an open UNKNOWN exit its reason. CAUGHT_UP and PAID_OFF also turn MET the promises that
 * exit expired (not those of an earlier episode).
 *
 * Returns how many promises became MET, or `false` when the exit was no longer an open UNKNOWN
 * one (someone classified it first); the caller decides whether that is an error.
 */
export async function classifyOpenExit(
  tx: RecoveryTx,
  exit: AccountExitRecord,
  reason: ExitReasonInput,
  now: Date
): Promise<number | false> {
  const { count } = await tx.accountExit.updateMany({
    where: { id: exit.id, reason: "UNKNOWN", reenteredAt: null },
    data: { reason, classifiedAt: now }
  });
  if (count !== 1) return false;
  if (reason !== "CAUGHT_UP" && reason !== "PAID_OFF") return 0;

  const met = await tx.paymentPromise.updateMany({
    where: { expiredByExitId: exit.id, status: "EXPIRED" },
    data: { status: "MET" }
  });
  return met.count;
}
