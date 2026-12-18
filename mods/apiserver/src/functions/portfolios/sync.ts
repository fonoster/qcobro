import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  DEFAULT_TIMEZONE,
  localDateString,
  portfolioSyncInputSchema,
  startOfLocalDay,
  withErrorHandlingAndValidation,
  type ContactCorrections,
  type PortfolioSyncInput,
  type PortfolioSyncResult
} from "@qcobro/common";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { checkSyncEntries, type AccountValues } from "./syncEntries.js";
import {
  CORRECTION_WINDOW_MS,
  isPaid,
  planSync,
  type ExistingAccount,
  type ExitStatus
} from "./syncPlan.js";
import { lockPortfolio, recordPortfolioTotals } from "./portfolioTotals.js";
import { applyPayments } from "./applyPayments.js";
import { buildRecoveryContext, CONTACT_LOG_TOUCH_SELECT } from "./recoveryContext.js";

// A whole portfolio is written in one transaction; Prisma's 5 s default would roll it back.
const SYNC_TIMEOUT_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Thrown to roll a dry run back once its result is known. */
class DryRun {
  constructor(readonly result: PortfolioSyncResult) {}
}

const ACCOUNT_SELECT = {
  id: true,
  externalId: true,
  archivedAt: true,
  syncRejectedAt: true,
  contactCorrections: true,
  lastSyncedAt: true,
  createdAt: true,
  fullName: true,
  phone: true,
  email: true,
  preferredLanguage: true,
  bestTimeToCall: true,
  customerSegment: true,
  principalAmount: true,
  outstandingPrincipal: true,
  termsAmount: true,
  termsFrequency: true,
  termsLength: true,
  outstandingBalance: true,
  daysPastDue: true,
  missedInstallments: true,
  lastPaymentDate: true,
  lastPaymentAmount: true,
  negotiationOptions: true,
  exits: {
    where: { reenteredAt: null },
    orderBy: { exitedAt: "desc" },
    take: 1,
    select: { id: true, reason: true, exitedAt: true }
  }
} as const satisfies Prisma.PortfolioAccountSelect;

type AccountRow = Prisma.PortfolioAccountGetPayload<{ select: typeof ACCOUNT_SELECT }>;

function toExisting(row: AccountRow): ExistingAccount {
  const { id, externalId, archivedAt, syncRejectedAt, contactCorrections, exits, ...rest } = row;
  const values: Partial<typeof rest> = { ...rest };
  delete values.lastSyncedAt;
  delete values.createdAt;
  return {
    id,
    externalId,
    archivedAt,
    syncRejectedAt,
    contactCorrections: contactCorrections as ContactCorrections,
    values: values as AccountValues,
    latestExit: exits[0] ?? null
  };
}

/**
 * Until when a moved promise keeps its receiving account quiet: the end of the promised date in
 * the workspace's timezone, or null once that date has passed. The promised date is stored as
 * midnight UTC of that date, so it is read as its UTC calendar date.
 */
export function promiseHoldUntil(dueDate: Date, now: Date, timeZone: string): Date | null {
  const due = dueDate.toISOString().slice(0, 10);
  if (due < localDateString(now, timeZone)) return null;
  const next = new Date(Date.parse(`${due}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  return startOfLocalDay(next, timeZone);
}

/**
 * `portfolios.sync`: describes one portfolio with one entry per account and its status, and
 * applies it in one transaction (see the `portfolio-accounts` spec). Entry values are checked one
 * entry at a time, so a bad entry goes to `rejected` and holds its account while the rest is
 * saved. A promise follows its loan to the account with the same externalId in another portfolio
 * of the same client; calls for one client run one at a time so each sees the other's work.
 */
export function createPortfolioSync(client: PrismaClient, workspaceRef: string) {
  const getSettings = createGetWorkspaceSettings(client as never);

  const fn = async (input: PortfolioSyncInput): Promise<PortfolioSyncResult> => {
    const { portfolioId, missingAccounts } = input;
    const dryRun = input.dryRun ?? false;
    const entries = checkSyncEntries(input.accounts as unknown as Record<string, unknown>[]);

    // Read before the transaction: it may insert the settings row, and recovering from a
    // concurrent insert doesn't work inside a Postgres transaction.
    // A dry run writes nothing, not even the settings row a first read would seed.
    const { timezone } = dryRun
      ? ((await client.workspaceSettings.findUnique({ where: { workspaceRef } })) ?? {
          timezone: DEFAULT_TIMEZONE
        })
      : await getSettings(workspaceRef);

    try {
      return await client.$transaction(
        async (tx) => {
          const { clientId } = await tx.portfolio.findUniqueOrThrow({
            where: { id: portfolioId },
            select: { clientId: true }
          });
          // Before the row lock: calls for portfolios of one client run one at a time.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceRef}), hashtext(${clientId}))`;
          await lockPortfolio(tx, portfolioId);
          const now = new Date();

          const rows = await tx.portfolioAccount.findMany({
            where: { portfolioId },
            select: ACCOUNT_SELECT
          });
          const plan = planSync(entries, rows.map(toExisting), missingAccounts, now);
          const result: PortfolioSyncResult = {
            dryRun,
            ...plan.result,
            recentPayments: {
              created: 0,
              updated: 0,
              voided: 0,
              unchanged: 0,
              ignored: { UNKNOWN_ACCOUNT: 0, OUTSIDE_STAY: 0, TOO_OLD: 0, VOIDED: 0 }
            }
          };
          const rowById = new Map(rows.map((r) => [r.id, r]));

          // --- Holds, creates, updates.
          if (plan.holds.length > 0) {
            await tx.portfolioAccount.updateMany({
              where: { id: { in: plan.holds.map((a) => a.id) } },
              data: { syncRejectedAt: now }
            });
          }
          const createdIds = new Map<string, string>();
          if (plan.creates.length > 0) {
            await tx.portfolioAccount.createMany({
              data: plan.creates.map(({ externalId, values }) => {
                const id = randomUUID();
                createdIds.set(externalId, id);
                // The call's own time: a payment's stay starts on this account's createdAt day.
                return {
                  id,
                  portfolioId,
                  externalId,
                  ...values,
                  lastSyncedAt: now,
                  createdAt: now
                };
              })
            });
          }
          for (const { account, values, contactCorrections } of plan.updates) {
            await tx.portfolioAccount.update({
              where: { id: account.id },
              data: { ...values, contactCorrections, syncRejectedAt: null, lastSyncedAt: now }
            });
          }

          // --- Returns: an undo reopens what the exit expired; anything else is a new stay.
          for (const { account, values, contactCorrections, undo } of plan.returns) {
            await tx.portfolioAccount.update({
              where: { id: account.id },
              data: {
                ...values,
                contactCorrections,
                archivedAt: null,
                syncRejectedAt: null,
                lastSyncedAt: now,
                ...(undo ? {} : { intentStatus: null, suppressUntil: null })
              }
            });
            const exit = account.latestExit;
            if (exit) {
              await tx.accountExit.update({ where: { id: exit.id }, data: { reenteredAt: now } });
            }
            if (undo) {
              await tx.paymentPromise.updateMany({
                where: { expiredByExitId: exit!.id, status: "EXPIRED" },
                data: { status: "PENDING", expiredByExitId: null }
              });
            } else {
              await tx.campaignAccountState.updateMany({
                where: { portfolioAccountId: account.id },
                data: { attemptCount: 0, attemptsToday: 0, suppressUntil: null }
              });
            }
          }

          // --- Corrections: the exit takes the new status, and the promises it resolved follow.
          for (const { account, status } of plan.corrections) {
            const exit = account.latestExit!;
            await tx.accountExit.update({
              where: { id: exit.id },
              data: { reason: status, classifiedAt: now }
            });
            await tx.paymentPromise.updateMany({
              where: { expiredByExitId: exit.id, status: { in: ["MET", "EXPIRED"] } },
              data: { status: isPaid(status) ? "MET" : "EXPIRED" }
            });
          }

          // --- Siblings: the same externalId in the other portfolios of this client.
          const movable = new Set<ExitStatus>(["UNKNOWN", "OTHER"]);
          const siblingNeeded = [
            ...plan.leaves.filter((l) => movable.has(l.status)).map((l) => l.account.externalId),
            ...plan.creates.map((c) => c.externalId),
            ...plan.returns.map((r) => r.account.externalId)
          ];
          const siblings =
            siblingNeeded.length === 0
              ? []
              : await tx.portfolioAccount.findMany({
                  where: {
                    externalId: { in: siblingNeeded },
                    portfolio: { workspaceRef, clientId, id: { not: portfolioId } }
                  },
                  orderBy: { createdAt: "desc" },
                  select: {
                    id: true,
                    externalId: true,
                    archivedAt: true,
                    exits: {
                      where: {
                        reason: { in: ["UNKNOWN", "OTHER"] },
                        reenteredAt: null,
                        exitedAt: { gte: new Date(now.getTime() - CORRECTION_WINDOW_MS) }
                      },
                      select: { id: true }
                    }
                  }
                });
          /** Moved promises, by the account that receives them, for its suppression. */
          const received = new Map<string, Date[]>();
          const receive = (accountId: string, dueDate: Date) =>
            received.set(accountId, [...(received.get(accountId) ?? []), dueDate]);

          // --- Leaves: archive, record the exit, resolve or move the PENDING promises.
          if (plan.leaves.length > 0) {
            const leaving = plan.leaves.map(({ account, status }) => {
              const row = rowById.get(account.id)!;
              return {
                id: randomUUID(),
                portfolioId,
                portfolioAccountId: account.id,
                reason: status,
                exitedAt: now,
                previousSyncAt: row.lastSyncedAt ?? row.createdAt,
                missedInstallments: row.missedInstallments,
                termsAmount: row.termsAmount
              };
            });
            const earliest = new Date(Math.min(...leaving.map((e) => e.previousSyncAt.getTime())));
            const logs = await tx.accountContactLog.findMany({
              where: {
                portfolioAccountId: { in: leaving.map((e) => e.portfolioAccountId) },
                contactedAt: { gt: earliest, lte: now }
              },
              select: CONTACT_LOG_TOUCH_SELECT
            });
            await tx.portfolioAccount.updateMany({
              where: { id: { in: leaving.map((e) => e.portfolioAccountId) } },
              data: { archivedAt: now, syncRejectedAt: null }
            });
            await tx.accountExit.createMany({
              data: leaving.map((exit) => ({
                ...exit,
                context: buildRecoveryContext(
                  logs,
                  exit.portfolioAccountId,
                  exit.previousSyncAt,
                  now
                ) as unknown as Prisma.InputJsonValue
              }))
            });

            const pending = await tx.paymentPromise.findMany({
              where: {
                portfolioAccountId: { in: leaving.map((e) => e.portfolioAccountId) },
                status: "PENDING"
              },
              select: { id: true, portfolioAccountId: true, dueDate: true }
            });
            for (const exit of leaving) {
              const promises = pending.filter(
                (p) => p.portfolioAccountId === exit.portfolioAccountId
              );
              if (promises.length === 0) continue;
              const ids = { id: { in: promises.map((p) => p.id) } };
              const externalId = rowById.get(exit.portfolioAccountId)!.externalId;
              const sibling = movable.has(exit.reason)
                ? siblings.find((s) => s.externalId === externalId && s.archivedAt === null)
                : undefined;
              if (sibling) {
                await tx.paymentPromise.updateMany({
                  where: ids,
                  data: { portfolioAccountId: sibling.id }
                });
                for (const p of promises) receive(sibling.id, p.dueDate);
              } else {
                await tx.paymentPromise.updateMany({
                  where: ids,
                  data: {
                    status: isPaid(exit.reason) ? "MET" : "EXPIRED",
                    expiredByExitId: exit.id
                  }
                });
              }
            }
          }

          // --- Arrivals: a created or returning account takes the promises a sibling's recent
          // UNKNOWN or OTHER exit expired.
          const arrivals = [
            ...plan.creates.map((c) => ({
              externalId: c.externalId,
              id: createdIds.get(c.externalId)!
            })),
            ...plan.returns.map((r) => ({ externalId: r.account.externalId, id: r.account.id }))
          ];
          for (const arrival of arrivals) {
            const exitIds = siblings
              .filter((s) => s.externalId === arrival.externalId)
              .flatMap((s) => s.exits.map((e) => e.id));
            if (exitIds.length === 0) continue;
            const expired = await tx.paymentPromise.findMany({
              where: { expiredByExitId: { in: exitIds }, status: "EXPIRED" },
              select: { id: true, dueDate: true }
            });
            if (expired.length === 0) continue;
            await tx.paymentPromise.updateMany({
              where: { id: { in: expired.map((p) => p.id) } },
              data: { portfolioAccountId: arrival.id, status: "PENDING", expiredByExitId: null }
            });
            for (const p of expired) receive(arrival.id, p.dueDate);
          }

          // --- A moved promise not yet due keeps the receiving account quiet until its date.
          for (const [accountId, dueDates] of received) {
            const holds = dueDates
              .map((d) => promiseHoldUntil(d, now, timezone))
              .filter((d): d is Date => d !== null);
            if (holds.length === 0) continue;
            const until = new Date(Math.max(...holds.map((d) => d.getTime())));
            await tx.portfolioAccount.updateMany({
              where: {
                id: accountId,
                OR: [{ suppressUntil: null }, { suppressUntil: { lt: until } }]
              },
              data: { suppressUntil: until }
            });
          }

          // --- Payments, after the accounts: an account created or leaving in this call is known.
          if (input.recentPayments && input.recentPayments.length > 0) {
            const payments = await applyPayments(tx, {
              portfolioId,
              entries: input.recentPayments as unknown as Record<string, unknown>[],
              now,
              timezone
            });
            result.recentPayments = payments.result;
            result.rejected.push(...payments.rejected);
          }

          await recordPortfolioTotals(tx as never, portfolioId, now, timezone, true);

          if (dryRun) throw new DryRun(result);
          return result;
        },
        { timeout: SYNC_TIMEOUT_MS }
      );
    } catch (err) {
      if (err instanceof DryRun) return err.result;
      throw err;
    }
  };

  return withErrorHandlingAndValidation(fn, portfolioSyncInputSchema);
}
