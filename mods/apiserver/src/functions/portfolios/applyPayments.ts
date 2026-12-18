import { Prisma } from "@prisma/client";
import { localDateString, type SyncRejectedEntry } from "@qcobro/common";
import {
  accountStays,
  checkPaymentEntries,
  planPayments,
  type PaymentsResult,
  type StoredPayment
} from "./syncPayments.js";

// Keeps every query under Postgres's 32,767 bind variables: clients resend a month of payments.
const IN_BATCH = 10_000;
// A created payment binds about 9 values.
const CREATE_BATCH = 2_000;
// A corrected payment binds 3 values.
const UPDATE_BATCH = 1_000;

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/** A calendar date as the UTC midnight it is stored and compared as. */
const dateOnly = (date: string) => new Date(`${date}T00:00:00Z`);

interface ApplyPaymentsInput {
  portfolioId: string;
  entries: Record<string, unknown>[];
  now: Date;
  timezone: string;
}

/**
 * Stores the `recentPayments` of one `portfolios.sync` call, inside its transaction and after its
 * accounts. Reads the stored payments first and writes only what changed: clients resend the same
 * month every day.
 */
export async function applyPayments(
  tx: Prisma.TransactionClient,
  { portfolioId, entries, now, timezone }: ApplyPaymentsInput
): Promise<{ result: PaymentsResult; rejected: SyncRejectedEntry[] }> {
  const today = localDateString(now, timezone);
  const checked = checkPaymentEntries(entries, today);

  const named = new Set(checked.map((e) => e.externalId));
  const rows = await tx.portfolioAccount.findMany({
    where: { portfolioId },
    select: {
      id: true,
      externalId: true,
      createdAt: true,
      archivedAt: true,
      exits: { select: { reason: true, exitedAt: true, reenteredAt: true } }
    }
  });
  const accounts = rows
    .filter((row) => named.has(row.externalId))
    .map((row) => ({
      id: row.id,
      externalId: row.externalId,
      stays: accountStays(row, now, timezone)
    }));

  const paymentIds = [
    ...new Set(checked.flatMap((e) => (e.kind === "rejected" ? [] : [e.paymentId])))
  ];
  const stored: StoredPayment[] = [];
  for (const batch of chunks(paymentIds, IN_BATCH)) {
    stored.push(
      ...(await tx.payment.findMany({
        where: { portfolioId, paymentId: { in: batch } },
        select: {
          id: true,
          portfolioAccountId: true,
          paymentId: true,
          date: true,
          amount: true,
          voidedAt: true
        }
      }))
    );
  }

  const plan = planPayments(checked, accounts, stored, today);

  for (const batch of chunks(plan.creates, CREATE_BATCH)) {
    await tx.payment.createMany({
      data: batch.map(({ portfolioAccountId, paymentId, date, amount, voided, source }) => ({
        portfolioId,
        portfolioAccountId,
        paymentId,
        date: date === null ? null : dateOnly(date),
        amount,
        voidedAt: voided ? now : null,
        source
      }))
    });
  }
  for (const batch of chunks(plan.updates, UPDATE_BATCH)) {
    const values = Prisma.join(
      batch.map(({ id, date, amount }) => Prisma.sql`(${id}, ${date}::date, ${amount}::float8)`)
    );
    await tx.$executeRaw`
      UPDATE "payments" AS p
      SET "date" = v."date", "amount" = v."amount", "updatedAt" = ${now}
      FROM (VALUES ${values}) AS v("id", "date", "amount")
      WHERE p."id" = v."id"`;
  }
  for (const batch of chunks(plan.voids, IN_BATCH)) {
    await tx.payment.updateMany({ where: { id: { in: batch } }, data: { voidedAt: now } });
  }

  return { result: plan.result, rejected: plan.rejected };
}
