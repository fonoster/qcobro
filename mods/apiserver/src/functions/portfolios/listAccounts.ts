import { Prisma, type PrismaClient } from "@prisma/client";
import {
  listAccountsInputSchema,
  readLoanColumns,
  withErrorHandlingAndValidation,
  type AccountStatus,
  type ListAccountsInput,
  type StoredPortfolioAccount
} from "@qcobro/common";

const ORDER = [{ fullName: "asc" as const }, { id: "asc" as const }];
const OMIT = { contactCorrections: true } as const;

/** The combining marks (U+0300 to U+036F) that NFD splits from their letter: "é" → "e" + mark. */
const MARKS = "[̀-ͯ]";
const stripAccents = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(new RegExp(MARKS, "g"), "");

/**
 * The accounts with the status: active ones for IN_PORTFOLIO, otherwise archived ones whose
 * latest exit has that reason (an account archived without an exit reads as UNKNOWN).
 */
function statusWhere(portfolioId: string, status: AccountStatus): Prisma.Sql {
  if (status === "IN_PORTFOLIO") {
    return Prisma.sql`"portfolioId" = ${portfolioId} AND "archivedAt" IS NULL`;
  }
  return Prisma.sql`"portfolioId" = ${portfolioId} AND "archivedAt" IS NOT NULL AND coalesce((
    SELECT e.reason::text FROM account_exits e WHERE e."portfolioAccountId" = portfolio_accounts.id
    ORDER BY e."exitedAt" DESC LIMIT 1), 'UNKNOWN') = ${status}`;
}

/**
 * Accounts whose name or externalId contains the text, ignoring case and accents. The phone
 * is compared by its digits, and only when the whole text could be a phone: otherwise the "1" of
 * "LN-1" would match nearly every number. `strpos` and not LIKE, so "%" and "_" are plain text.
 */
function searchWhere(search: string): Prisma.Sql {
  const text = stripAccents(search);
  const contains = (column: Prisma.Sql) =>
    Prisma.sql`strpos(regexp_replace(normalize(lower(${column}), NFD), ${MARKS}, '', 'g'), ${text}) > 0`;
  const matches = [contains(Prisma.sql`"fullName"`), contains(Prisma.sql`"externalId"`)];

  const digits = /^[\d\s()+.-]+$/.test(search) ? search.replace(/\D/g, "") : "";
  if (digits) {
    matches.push(
      Prisma.sql`strpos(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), ${digits}) > 0`
    );
  }
  return Prisma.sql`(${Prisma.join(matches, " OR ")})`;
}

/** A row as listed: the old loan names read null as 0, the new names keep null. */
function toRow(account: StoredPortfolioAccount, status: AccountStatus) {
  return {
    ...readLoanColumns(account),
    status,
    originalPrincipal: account.principalAmount,
    installmentAmount: account.termsAmount,
    installmentFrequency: account.termsFrequency,
    totalInstallments: account.termsLength
  };
}

/**
 * A page of a portfolio's accounts with one status (active ones by default) by name, and how
 * many there are (or match `search`).
 */
export function createListAccounts(
  client: Pick<PrismaClient, "portfolioAccount" | "$queryRaw" | "$transaction">
) {
  const fn = async ({ portfolioId, limit, offset, search, status }: ListAccountsInput) => {
    if (!search && status === "IN_PORTFOLIO") {
      const where = { portfolioId, archivedAt: null };
      const [items, total] = await client.$transaction([
        client.portfolioAccount.findMany({
          where,
          omit: OMIT,
          orderBy: ORDER,
          take: limit,
          skip: offset
        }),
        client.portfolioAccount.count({ where })
      ]);
      return { items: items.map((a) => toRow(a, status)), total };
    }

    const where = search
      ? Prisma.sql`${statusWhere(portfolioId, status)} AND ${searchWhere(search)}`
      : statusWhere(portfolioId, status);
    const [page, [{ total }]] = await client.$transaction([
      client.$queryRaw<{ id: string }[]>`
        SELECT id FROM portfolio_accounts WHERE ${where}
        ORDER BY "fullName", id LIMIT ${limit} OFFSET ${offset}`,
      client.$queryRaw<[{ total: number }]>`
        SELECT count(*)::int AS total FROM portfolio_accounts WHERE ${where}`
    ]);
    const items = await client.portfolioAccount.findMany({
      where: { id: { in: page.map((row) => row.id) } },
      omit: OMIT,
      orderBy: ORDER
    });
    return { items: items.map((a) => toRow(a, status)), total };
  };

  return withErrorHandlingAndValidation(fn, listAccountsInputSchema);
}
