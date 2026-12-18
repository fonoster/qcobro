import { z } from "zod";
import { normalizePhoneE164 } from "../utils/normalizePhone.js";

export const createPortfolioSchema = z.object({
  name: z.string().min(1).max(120),
  clientId: z.string().min(1).max(120)
});
export type CreatePortfolioInput = z.infer<typeof createPortfolioSchema>;

export const updatePortfolioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120).optional(),
  // `archived` toggles the portfolio's archived state: true sets `archivedAt` to
  // now, false clears it (restore). There is no separate status concept.
  archived: z.boolean().optional()
});
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioSchema>;

export const deletePortfolioSchema = z.object({
  id: z.string().min(1)
});
export type DeletePortfolioInput = z.infer<typeof deletePortfolioSchema>;

export const listAccountsInputSchema = z.object({
  portfolioId: z.string(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
  // Text contained in the name, externalId or phone; "" means no filter.
  search: z.string().trim().optional(),
  // IN_PORTFOLIO lists the active accounts; any other status, those that left with it.
  status: z
    .enum(["IN_PORTFOLIO", "CAUGHT_UP", "PAID_OFF", "WRITTEN_OFF", "OTHER", "UNKNOWN"])
    .default("IN_PORTFOLIO")
});
export type ListAccountsInput = z.infer<typeof listAccountsInputSchema>;

// Corrects one account's contact fields by hand. An omitted field is unchanged and `null`
// clears it; balances and terms only change through the sync.
export const updateAccountInputSchema = z
  .object({
    portfolioId: z.string().min(1),
    externalId: z.string().min(1),
    fullName: z.string().trim().min(1).optional(),
    phone: z
      .string()
      .trim()
      .transform((value, ctx) => {
        const phone = normalizePhoneE164(value);
        if (phone) return phone;
        ctx.addIssue({
          code: "custom",
          message: "must be a valid phone number with country code, e.g. +18091234567"
        });
        return z.NEVER;
      })
      .nullable()
      .optional(),
    email: z.string().trim().email().nullable().optional()
  })
  .superRefine((input, ctx) => {
    if (input.fullName === undefined && input.phone === undefined && input.email === undefined) {
      ctx.addIssue({ code: "custom", message: "send at least one of fullName, phone or email" });
    }
  });
export type UpdateAccountInput = z.infer<typeof updateAccountInputSchema>;

export const EXIT_REASONS = ["CAUGHT_UP", "PAID_OFF", "WRITTEN_OFF", "OTHER"] as const;
export type ExitReasonInput = (typeof EXIT_REASONS)[number];

// Window a contact-rate query can be computed over. 7 days is the default: a whole number of
// weeks (collections activity has a weekday shape, so a window that isn't a multiple of 7 mixes
// weekday compositions as it slides) balancing responsiveness against week-over-week stability.
// 28 rather than 30 for the same reason. 24h is noisy but is the one window that catches a
// same-day provider outage.
export const contactStatsPeriodSchema = z.enum(["24h", "7d", "14d", "28d"]);
export type ContactStatsPeriod = z.infer<typeof contactStatsPeriodSchema>;

export const contactStatsInputSchema = z.object({
  period: contactStatsPeriodSchema.default("7d")
});
export type ContactStatsInput = z.infer<typeof contactStatsInputSchema>;
