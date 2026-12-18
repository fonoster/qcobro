import type { LoanColumn } from "../types/portfolios.js";

const zero = (value: number | null) => (value === null ? 0 : value);

/**
 * An account's loan columns as every response and template reads them: a column the lender
 * didn't send (null) reads as 0.
 */
export function readLoanColumns<T extends Record<LoanColumn, number | null>>(
  account: T
): Omit<T, LoanColumn> & Record<LoanColumn, number> {
  return {
    ...account,
    principalAmount: zero(account.principalAmount),
    termsAmount: zero(account.termsAmount),
    termsLength: zero(account.termsLength),
    daysPastDue: zero(account.daysPastDue),
    missedInstallments: zero(account.missedInstallments)
  };
}
