import { Prisma, type PrismaClient } from "@prisma/client";
import {
  listAccountsInputSchema,
  readLoanColumns,
  withErrorHandlingAndValidation,
  type ListAccountsInput
} from "@qcobro/common";

const ORDER = [{ fullName: "asc" as const }, { id: "asc" as const }];
const OMIT = { contactCorrections: true } as const;

/** The combining marks (U+0300 to U+036F) that NFD splits from their letter: "é" → "e" + mark. */
const MARKS = "[̀-ͯ]";
const stripAccents = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(new RegExp(MARKS, "g"), "");

/**
 * Active accounts whose name or externalId contains the text, ignoring case and accents. The phone
 * is compared by its digits, and only when the whole text could be a phone: otherwise the "1" of
 * "LN-1" would match nearly every number. `strpos` and not LIKE, so "%" and "_" are plain text.
 */
function searchWhere(portfolioId: string, search: string): Prisma.Sql {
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
  return Prisma.sql`"portfolioId" = ${portfolioId} AND "archivedAt" IS NULL AND (${Prisma.join(matches, " OR ")})`;
}

/** A page of a portfolio's active accounts by name, and how many there are (or match `search`). */
export function createListAccounts(
  client: Pick<PrismaClient, "portfolioAccount" | "$queryRaw" | "$transaction">
) {
  const fn = async ({ portfolioId, limit, offset, search }: ListAccountsInput) => {
    if (!search) {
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
      return { items: items.map(readLoanColumns), total };
    }

    const where = searchWhere(portfolioId, search);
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
    return { items: items.map(readLoanColumns), total };
  };

  return withErrorHandlingAndValidation(fn, listAccountsInputSchema);
}
