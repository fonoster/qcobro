import { randomUUID } from "node:crypto";
import {
  createValidatePhoneE164,
  localDateString,
  normalizePhoneE164,
  syncAccountsInputSchema,
  withErrorHandlingAndValidation,
  type AccountExitRecord,
  type ContactCorrections,
  type ExitReason,
  type ExitReasonInput,
  type SyncAccountState,
  type SyncAccountsClient,
  type SyncAccountsInput,
  type SyncResult
} from "@qcobro/common";
import { businessError } from "../businessError.js";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { applyPayments, checkPaymentDates, lockPayments } from "./applyPayments.js";
import { classifyOpenExit } from "./classifyOpenExit.js";
import { buildRecoveryContext } from "./recoveryContext.js";

// Large REPLACE syncs exit many accounts in one transaction; Prisma's 5 s default for
// interactive transactions would roll the whole sync back.
const SYNC_TIMEOUT_MS = 60_000;

/**
 * What a row may write over an account's hand-corrected contact fields. A correction stays while
 * the file sends the value it had before it, or none; any other value wins and ends it.
 */
function applyContactCorrections(
  corrections: ContactCorrections,
  incoming: { fullName: string; phone: string | null; email: string | null }
) {
  const write: ContactCorrections = { ...incoming };
  const contactCorrections: ContactCorrections = { ...corrections };
  for (const field of Object.keys(corrections) as (keyof ContactCorrections)[]) {
    const recorded = corrections[field];
    const before =
      field === "phone" && recorded ? (normalizePhoneE164(recorded) ?? recorded) : recorded;
    if (incoming[field] === null || incoming[field] === before) delete write[field];
    else delete contactCorrections[field];
  }
  return { ...write, contactCorrections };
}

type NewExit = Omit<AccountExitRecord, "classifiedAt" | "reenteredAt" | "context">;

/**
 * Writes a batch of account rows into a portfolio, and the accounts that left with a reason
 * (`exits`, any mode) or without one (missing from a REPLACE batch: UNKNOWN). It also stores the
 * payments the client received, the only source of collected money, and records the portfolio's
 * outstanding principal for the workspace-local day. All of it happens in one transaction, with
 * the portfolio row locked, so a failed sync leaves nothing behind and overlapping syncs can't
 * double count.
 */
export function createSyncAccounts(client: SyncAccountsClient, workspaceRef: string) {
  const validatePhone = createValidatePhoneE164();
  const getSettings = createGetWorkspaceSettings(client);

  const fn = async (params: SyncAccountsInput): Promise<SyncResult> => {
    const { portfolioId, mode, rows, exits, payments } = params;

    // Normalize every row's phone to canonical E.164 up front, before any DB write. An
    // unparseable phone fails the whole sync call — same atomicity as every other invalid
    // field on the row schema (e.g. a negative outstandingBalance already rejects the whole
    // batch) — rather than silently persisting a non-canonical number that inbound WhatsApp
    // matching (loadByPhoneAndSender) would then fail to correlate.
    const normalizedPhones = new Map<string, string | null>();
    for (const row of rows) {
      normalizedPhones.set(
        row.externalId,
        row.phone ? await validatePhone({ phone: row.phone }) : null
      );
    }

    // Read before the transaction: it may insert the settings row, and recovering from a
    // concurrent insert doesn't work inside a Postgres transaction.
    const { timezone } = await getSettings(workspaceRef);
    checkPaymentDates(payments, timezone);

    return client.$transaction(
      async (tx) => {
        // First statement, before the portfolio row: every sync takes the locks in this order.
        if (payments.length > 0) await lockPayments(tx, workspaceRef);
        await tx.$queryRaw`SELECT id FROM portfolios WHERE id = ${portfolioId} FOR UPDATE`;
        const now = new Date();

        const existing = (await tx.portfolioAccount.findMany({
          where: { portfolioId },
          select: {
            id: true,
            externalId: true,
            archivedAt: true,
            missedInstallments: true,
            termsAmount: true,
            lastSyncedAt: true,
            createdAt: true,
            contactCorrections: true
          }
        })) as unknown as SyncAccountState[];
        const byExternalId = new Map(existing.map((a) => [a.externalId, a]));
        // Every account of the portfolio, archived and created by this call included.
        const accountIds = new Map(existing.map((a) => [a.externalId, a.id]));

        const unknownIds = exits.map((e) => e.externalId).filter((id) => !byExternalId.has(id));
        if (unknownIds.length > 0) {
          throw businessError(
            "exits",
            `externalId(s) not in this portfolio: ${unknownIds.join(", ")}`
          );
        }

        // Open exits (latest, not re-entered) of archived accounts this batch mentions: they
        // either come back in `rows` or get a reason through `exits`.
        const archivedMentioned = [
          ...rows.map((r) => byExternalId.get(r.externalId)),
          ...exits.map((e) => byExternalId.get(e.externalId))
        ].filter((a): a is SyncAccountState => !!a && a.archivedAt !== null);
        const openExits = new Map<string, AccountExitRecord>();
        if (archivedMentioned.length > 0) {
          const found = await tx.accountExit.findMany({
            where: {
              portfolioAccountId: { in: archivedMentioned.map((a) => a.id) },
              reenteredAt: null
            },
            orderBy: { exitedAt: "desc" }
          });
          for (const exit of found) {
            if (!openExits.has(exit.portfolioAccountId))
              openExits.set(exit.portfolioAccountId, exit);
          }
        }

        // --- Rows: create or update, detect re-entries.
        const compares = mode === "UPDATE_EXISTING" || mode === "REPLACE";
        const reentered: string[] = [];
        let created = 0;
        let updated = 0;

        for (const row of rows) {
          const { externalId, lastPaymentDate, termsAmount, missedInstallments, ...rest } = row;
          const contact = {
            fullName: rest.fullName,
            phone: normalizedPhones.get(externalId) ?? null,
            email: rest.email ?? null
          };
          const fields = {
            preferredLanguage: rest.preferredLanguage ?? null,
            bestTimeToCall: rest.bestTimeToCall ?? null,
            customerSegment: rest.customerSegment ?? null,
            principalAmount: rest.principalAmount,
            outstandingPrincipal: rest.outstandingPrincipal ?? null,
            termsFrequency: rest.termsFrequency ?? null,
            termsLength: rest.termsLength,
            outstandingBalance: rest.outstandingBalance,
            daysPastDue: rest.daysPastDue,
            lastPaymentDate: lastPaymentDate ? new Date(lastPaymentDate) : null,
            lastPaymentAmount: rest.lastPaymentAmount ?? null,
            negotiationOptions: rest.negotiationOptions ?? null,
            lastSyncedAt: now
          };
          const account = byExternalId.get(externalId);

          if (!account) {
            const { id } = await tx.portfolioAccount.create({
              data: {
                portfolioId,
                externalId,
                archivedAt: null,
                ...contact,
                ...fields,
                termsAmount: termsAmount ?? 0,
                missedInstallments: missedInstallments ?? 0
              }
            });
            accountIds.set(externalId, id);
            created++;
          } else if (compares) {
            if (account.archivedAt !== null) {
              const open = openExits.get(account.id);
              if (open) reentered.push(open.id);
            }
            await tx.portfolioAccount.update({
              where: { portfolioId_externalId: { portfolioId, externalId } },
              data: {
                ...fields,
                ...applyContactCorrections(account.contactCorrections, contact),
                ...(termsAmount !== undefined ? { termsAmount } : {}),
                ...(missedInstallments !== undefined ? { missedInstallments } : {}),
                archivedAt: null
              }
            });
            updated++;
          }
        }

        // --- Exits: new exits for active accounts, late reasons for open UNKNOWN exits.
        const newExits: NewExit[] = [];
        const lateClassifications: { exit: AccountExitRecord; reason: ExitReasonInput }[] = [];
        let skipped = 0;

        const newExit = (account: SyncAccountState, reason: ExitReason) => {
          newExits.push({
            id: randomUUID(),
            portfolioId,
            portfolioAccountId: account.id,
            reason,
            exitedAt: now,
            previousSyncAt: account.lastSyncedAt ?? account.createdAt,
            missedInstallments: account.missedInstallments,
            termsAmount: account.termsAmount
          });
        };

        for (const entry of exits) {
          const account = byExternalId.get(entry.externalId)!;
          if (account.archivedAt === null) {
            newExit(account, entry.reason);
            continue;
          }
          const open = openExits.get(account.id);
          if (open && open.reason === "UNKNOWN") {
            lateClassifications.push({ exit: open, reason: entry.reason });
          } else {
            skipped++;
          }
        }

        if (mode === "REPLACE") {
          const listed = new Set([
            ...rows.map((r) => r.externalId),
            ...exits.map((e) => e.externalId)
          ]);
          for (const account of existing) {
            if (account.archivedAt === null && !listed.has(account.externalId)) {
              newExit(account, "UNKNOWN");
            }
          }
        }

        // --- Writes.
        if (reentered.length > 0) {
          await tx.accountExit.updateMany({
            where: { id: { in: reentered } },
            data: { reenteredAt: now }
          });
        }

        if (newExits.length > 0) {
          const exitRows = newExits.map((exit) => ({
            id: exit.id,
            portfolioId: exit.portfolioId,
            portfolioAccountId: exit.portfolioAccountId,
            reason: exit.reason,
            exitedAt: exit.exitedAt,
            previousSyncAt: exit.previousSyncAt,
            missedInstallments: exit.missedInstallments,
            termsAmount: exit.termsAmount,
            context: buildRecoveryContext([], exit.portfolioAccountId, now, now)
          }));
          await tx.portfolioAccount.updateMany({
            where: { portfolioId, id: { in: exitRows.map((e) => e.portfolioAccountId) } },
            data: { archivedAt: now }
          });
          await tx.accountExit.createMany({ data: exitRows });

          const paid = exitRows.filter((e) => e.reason === "CAUGHT_UP" || e.reason === "PAID_OFF");
          if (paid.length > 0) {
            await tx.paymentPromise.updateMany({
              where: {
                portfolioAccountId: { in: paid.map((e) => e.portfolioAccountId) },
                status: "PENDING"
              },
              data: { status: "MET" }
            });
          }

          // Accounts that left without paying: their PENDING promises expire, tagged with
          // the exit so a later CAUGHT_UP/PAID_OFF classification can turn exactly these MET.
          const notPaid = exitRows.filter(
            (e) => e.reason !== "CAUGHT_UP" && e.reason !== "PAID_OFF"
          );
          if (notPaid.length > 0) {
            const withPending = await tx.paymentPromise.findMany({
              where: {
                portfolioAccountId: { in: notPaid.map((e) => e.portfolioAccountId) },
                status: "PENDING"
              },
              select: { portfolioAccountId: true }
            });
            const pendingAccounts = new Set(withPending.map((p) => p.portfolioAccountId));
            for (const exit of notPaid.filter((e) => pendingAccounts.has(e.portfolioAccountId))) {
              await tx.paymentPromise.updateMany({
                where: { portfolioAccountId: exit.portfolioAccountId, status: "PENDING" },
                data: { status: "EXPIRED", expiredByExitId: exit.id }
              });
            }
          }
        }

        let classified = 0;
        for (const { exit, reason } of lateClassifications) {
          if ((await classifyOpenExit(tx, exit, reason, now)) === false) skipped++;
          else classified++;
        }

        const paymentsResult = await applyPayments(tx, {
          portfolioId,
          workspaceRef,
          timezone,
          payments,
          accountIds
        });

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
            // A call without rows isn't a sync of the client's file: the date stays.
            ...(rows.length > 0 || mode === "REPLACE" ? { lastSyncedAt: now } : {})
          }
        });

        // `_sum` skips nulls, so the total is known only when every active account has a value.
        const assignedPrincipal =
          totals._count.outstandingPrincipal === total
            ? (totals._sum.outstandingPrincipal ?? 0)
            : null;
        const day = new Date(`${localDateString(now, timezone)}T00:00:00Z`);
        await tx.portfolioDailyPrincipal.upsert({
          where: { portfolioId_day: { portfolioId, day } },
          create: { portfolioId, day, assignedPrincipal },
          update: { assignedPrincipal }
        });

        const exitsByReason: SyncResult["exitsByReason"] = {
          CAUGHT_UP: 0,
          PAID_OFF: 0,
          WRITTEN_OFF: 0,
          OTHER: 0,
          UNKNOWN: 0,
          classified,
          skipped
        };
        for (const exit of newExits) exitsByReason[exit.reason]++;

        return {
          created,
          updated,
          archived: newExits.length,
          total,
          exitsByReason,
          payments: paymentsResult
        };
      },
      { timeout: SYNC_TIMEOUT_MS }
    );
  };

  return withErrorHandlingAndValidation(fn, syncAccountsInputSchema);
}
