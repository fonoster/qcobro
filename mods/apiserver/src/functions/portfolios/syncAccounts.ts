import { randomUUID } from "node:crypto";
import {
  createValidatePhoneE164,
  normalizePhoneE164,
  syncAccountsInputSchema,
  withErrorHandlingAndValidation,
  type AccountExitRecord,
  type ContactCorrections,
  type ExitEntryInput,
  type ExitReason,
  type SyncAccountState,
  type SyncAccountsClient,
  type SyncAccountsInput,
  type SyncResult
} from "@qcobro/common";
import { businessError } from "../businessError.js";
import { createGetWorkspaceSettings } from "../workspaceSettings/getWorkspaceSettings.js";
import { classifyOpenExit } from "./classifyOpenExit.js";
import { lockPortfolio, recordPortfolioTotals } from "./portfolioTotals.js";
import { buildRecoveryContext } from "./recoveryContext.js";

// Large REPLACE syncs exit many accounts in one transaction; Prisma's 5 s default for
// interactive transactions would roll the whole sync back.
const SYNC_TIMEOUT_MS = 60_000;

/**
 * What a row may write over an account's hand-corrected contact fields. A correction stays while
 * the file sends the value it had before it, or none; any other value wins and ends it.
 */
export function applyContactCorrections(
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
 * Writes a batch of account rows into a portfolio and records the accounts that left with a
 * reason (`exits`, any mode) or without one (missing from a REPLACE batch: UNKNOWN). It records
 * no money: Recuperado comes only from the payments the client sends. CAUGHT_UP and PAID_OFF
 * exits turn the account's pending promises MET. All of it happens in one transaction, with the
 * portfolio row locked, so a failed sync leaves nothing behind. It also records the portfolio's
 * outstanding principal for the workspace-local day.
 */
export function createSyncAccounts(client: SyncAccountsClient, workspaceRef: string) {
  const validatePhone = createValidatePhoneE164();
  const getSettings = createGetWorkspaceSettings(client);

  const fn = async (params: SyncAccountsInput): Promise<SyncResult> => {
    const { portfolioId, mode, rows, exits } = params;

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

    return client.$transaction(
      async (tx) => {
        await lockPortfolio(tx, portfolioId);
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
            await tx.portfolioAccount.create({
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
                archivedAt: null,
                // A row this sync writes ends a portfolios.sync hold.
                syncRejectedAt: null
              }
            });
            updated++;
          }
        }

        // --- Exits: new exits for active accounts, late reasons for open UNKNOWN exits.
        const newExits: NewExit[] = [];
        const lateClassifications: { exit: AccountExitRecord; entry: ExitEntryInput }[] = [];
        let skipped = 0;

        // The exit keeps the account's stored values; any sent with the exit are ignored.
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
            lateClassifications.push({ exit: open, entry });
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
            // Exits keep a context column; it records no gestiones now.
            context: buildRecoveryContext([], exit.portfolioAccountId, now, now)
          }));
          await tx.portfolioAccount.updateMany({
            where: { portfolioId, id: { in: exitRows.map((e) => e.portfolioAccountId) } },
            data: { archivedAt: now }
          });
          await tx.accountExit.createMany({ data: exitRows });

          const recovered = exitRows.filter(
            (e) => e.reason === "CAUGHT_UP" || e.reason === "PAID_OFF"
          );
          if (recovered.length > 0) {
            await tx.paymentPromise.updateMany({
              where: {
                portfolioAccountId: { in: recovered.map((e) => e.portfolioAccountId) },
                status: "PENDING"
              },
              data: { status: "MET" }
            });
          }

          // Accounts that left without recovering: their PENDING promises expire, tagged with
          // the exit so a later CAUGHT_UP/PAID_OFF classification can turn exactly these MET.
          const notRecovered = exitRows.filter(
            (e) => e.reason !== "CAUGHT_UP" && e.reason !== "PAID_OFF"
          );
          if (notRecovered.length > 0) {
            const withPending = await tx.paymentPromise.findMany({
              where: {
                portfolioAccountId: { in: notRecovered.map((e) => e.portfolioAccountId) },
                status: "PENDING"
              },
              select: { portfolioAccountId: true }
            });
            const pendingAccounts = new Set(withPending.map((p) => p.portfolioAccountId));
            for (const exit of notRecovered.filter((e) =>
              pendingAccounts.has(e.portfolioAccountId)
            )) {
              await tx.paymentPromise.updateMany({
                where: { portfolioAccountId: exit.portfolioAccountId, status: "PENDING" },
                data: { status: "EXPIRED", expiredByExitId: exit.id }
              });
            }
          }
        }

        let classified = 0;
        for (const { exit, entry } of lateClassifications) {
          const outcome = await classifyOpenExit(tx, exit, entry, now);
          if (outcome === false) {
            skipped++;
            continue;
          }
          classified++;
        }

        // A call with only exits isn't a sync of the client's file: the date stays.
        const total = await recordPortfolioTotals(
          tx,
          portfolioId,
          now,
          timezone,
          rows.length > 0 || mode === "REPLACE"
        );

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
          exitsByReason
        };
      },
      { timeout: SYNC_TIMEOUT_MS }
    );
  };

  return withErrorHandlingAndValidation(fn, syncAccountsInputSchema);
}
