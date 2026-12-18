import {
  readLoanColumns,
  updateAccountInputSchema,
  withErrorHandlingAndValidation,
  type ContactCorrections,
  type PortfolioAccountRecord,
  type UpdateAccountClient,
  type UpdateAccountInput
} from "@qcobro/common";
import { businessError } from "../businessError.js";

// A sync can hold the portfolio lock for up to its own 60 s timeout; Prisma's 5 s default would
// fail a correction that only had to wait for it.
const UPDATE_TIMEOUT_MS = 60_000;

const CONTACT_FIELDS = ["fullName", "phone", "email"] as const;

/**
 * Corrects one active account's name, phone or email by hand, writing only the fields sent. The
 * first correction of a field records the value the client's file had, so the sync can tell a new
 * value in the file from the old one (see `applyContactCorrections` in contactCorrections.ts). It isn't a
 * sync: `lastSyncedAt`, balances, exits and recoveries don't change.
 */
export function createUpdateAccount(client: UpdateAccountClient) {
  const fn = async (input: UpdateAccountInput): Promise<PortfolioAccountRecord> =>
    client.$transaction(
      async (tx) => {
        // Same row lock as the sync, taken before reading the account, so the two can't overwrite
        // each other's correction record.
        await tx.$queryRaw`SELECT id FROM portfolios WHERE id = ${input.portfolioId} FOR UPDATE`;

        const account = await tx.portfolioAccount.findFirst({
          where: { portfolioId: input.portfolioId, externalId: input.externalId, archivedAt: null }
        });
        if (!account) {
          throw businessError(
            "externalId",
            `no active account "${input.externalId}" in this portfolio`
          );
        }

        const sent = Object.fromEntries(
          CONTACT_FIELDS.filter((f) => input[f] !== undefined).map((f) => [f, input[f]])
        ) as ContactCorrections;
        const before = Object.fromEntries(
          Object.keys(sent).map((f) => [f, account[f as keyof ContactCorrections]])
        ) as ContactCorrections;

        const updated = await tx.portfolioAccount.update({
          where: { id: account.id },
          // An earlier record wins: a second correction keeps the file's value, not the first
          // correction's.
          data: { ...sent, contactCorrections: { ...before, ...account.contactCorrections } },
          omit: { contactCorrections: true }
        });
        return readLoanColumns(updated);
      },
      { timeout: UPDATE_TIMEOUT_MS }
    );

  return withErrorHandlingAndValidation(fn, updateAccountInputSchema);
}
