import {
  recoveryListInputSchema,
  withErrorHandlingAndValidation,
  type RecoveryListInput,
  type RecoveryListItem,
  type RecoveryReadClient
} from "@qcobro/common";
import { paymentWhere } from "./period.js";

type PaymentRow = Omit<RecoveryListItem, "externalId" | "fullName" | "date"> & {
  date: Date;
  portfolioAccount: { externalId: string; fullName: string };
};

/** The payments dated in a period, newest first, with the account's id and name. */
export function createRecoveryList(
  client: Pick<RecoveryReadClient, "payment">,
  workspaceRef: string
) {
  const fn = async (
    input: RecoveryListInput
  ): Promise<{ items: RecoveryListItem[]; total: number }> => {
    const where = {
      ...paymentWhere(workspaceRef, input),
      ...(input.hasGestion !== undefined ? { hasGestion: input.hasGestion } : {})
    };
    const [rows, total] = await Promise.all([
      client.payment.findMany({
        where,
        include: { portfolioAccount: { select: { externalId: true, fullName: true } } },
        // Many payments share a date: the id keeps the pages from repeating or skipping one.
        orderBy: [{ date: "desc" }, { id: "desc" }],
        take: input.limit,
        skip: input.offset
      }),
      client.payment.count({ where })
    ]);
    const items = (rows as unknown as PaymentRow[]).map((p) => ({
      id: p.id,
      portfolioId: p.portfolioId,
      portfolioAccountId: p.portfolioAccountId,
      externalId: p.portfolioAccount.externalId,
      fullName: p.portfolioAccount.fullName,
      paymentId: p.paymentId,
      date: p.date.toISOString().slice(0, 10),
      amount: p.amount,
      context: p.context
    }));
    return { items, total };
  };

  return withErrorHandlingAndValidation(fn, recoveryListInputSchema);
}
