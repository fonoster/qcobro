import { z } from "zod";
import type { Client } from "@qcobro/sdk";
import { SYNC_STATUSES } from "@qcobro/common";
import { runTool } from "./toolResult.js";

const text = z.string().nullable().optional();
const amount = z.number().nullable().optional();

/**
 * One account and its status. Strict, so a misspelled key is refused instead of dropped; values
 * are judged by the server one entry at a time.
 */
const entrySchema = z.strictObject({
  externalId: z.string().min(1),
  status: z.enum(SYNC_STATUSES),
  fullName: z.string().optional(),
  outstandingBalance: z.number().optional(),
  outstandingPrincipal: amount,
  phone: text.describe("E.164, e.g. +18095550123"),
  email: text,
  preferredLanguage: text,
  bestTimeToCall: text,
  customerSegment: text,
  originalPrincipal: amount,
  installmentAmount: amount,
  installmentFrequency: text,
  totalInstallments: amount,
  daysPastDue: amount,
  missedInstallments: amount,
  lastPaymentDate: text.describe("YYYY-MM-DD"),
  lastPaymentAmount: amount,
  negotiationOptions: text
});

/** One payment the lender received; a void needs only its ids. */
const paymentSchema = z.strictObject({
  externalId: z.string().min(1),
  paymentId: z.string().min(1).describe("the lender's own id for the payment; never changes"),
  date: z.string().optional().describe("YYYY-MM-DD, the day the customer paid"),
  amount: z.number().optional().describe("above 0"),
  voided: z.boolean().optional().describe("true: the payment no longer exists")
});

/** The `portfolios_sync` tool input: strict at every depth, and without `missingAccounts`. */
export const portfoliosSyncToolSchema = z.strictObject({
  portfolioId: z.string().min(1),
  accounts: z.array(entrySchema),
  recentPayments: z.array(paymentSchema).optional(),
  dryRun: z.boolean().optional()
});
export type PortfoliosSyncToolInput = z.infer<typeof portfoliosSyncToolSchema>;

/** Sends `portfolios.sync` with `missingAccounts: "KEEP"`: an assistant never removes the rest. */
export function createPortfoliosSync(client: Client) {
  return (params: PortfoliosSyncToolInput) =>
    runTool(() =>
      client.portfolios.sync({
        ...params,
        missingAccounts: "KEEP",
        accounts: params.accounts as Parameters<Client["portfolios"]["sync"]>[0]["accounts"]
      })
    );
}
