import { useCallback, useMemo } from "react";
import { createMoneyFormatters, DEFAULT_LOCALE, type Locale } from "@qcobro/common";
import { trpc } from "./trpc.js";

/** The active workspace's display currency (defaults to USD while loading/unset). */
export function useWorkspaceCurrency(): string {
  const q = trpc.workspaceSettings.get.useQuery();
  return q.data?.currency ?? "USD";
}

/**
 * The active workspace's IANA timezone, or `undefined` while the settings load: a date range
 * computed from a guessed timezone could fetch the wrong day's figures for a moment.
 */
export function useWorkspaceTimezone(): string | undefined {
  const q = trpc.workspaceSettings.get.useQuery();
  return q.data?.timezone;
}

/**
 * The active workspace's number-formatting locale (defaults while loading/unset).
 *
 * The reach-out preview renders templates client-side, so it has to format amounts the same
 * way the server will — otherwise an operator previews `9,500` and sends something else.
 */
export function useWorkspaceLocale(): Locale {
  const q = trpc.workspaceSettings.get.useQuery();
  return (q.data?.locale as Locale | undefined) ?? DEFAULT_LOCALE;
}

/**
 * The console's money formatter: workspace currency and locale, cents only when the amount
 * has them. Formatters are memoized on `[locale, currency]` so a table rendering many rows
 * reuses one `Intl.NumberFormat` pair instead of constructing one per cell.
 */
export function useMoney(): (value: number) => string {
  const currency = useWorkspaceCurrency();
  const locale = useWorkspaceLocale();
  const { integer, fractional } = useMemo(
    () => createMoneyFormatters(locale, currency),
    [locale, currency]
  );
  return useCallback(
    (value: number) => {
      if (!Number.isFinite(value)) return "";
      // Totals reach the console through SUM aggregates over Float columns (and a second
      // client-side reduce on the dashboard), so a balance that is genuinely round arrives as
      // 30001.000000000004. Rounding to cents here — at the display boundary, where the value
      // stops being arithmetic and becomes text — is what makes `Number.isInteger` answer the
      // question actually being asked: "does this amount have cents?"
      const amount = Math.round(value * 100) / 100;
      return (Number.isInteger(amount) ? integer : fractional).format(amount);
    },
    [integer, fractional]
  );
}

/** Formats a rate (0.1 is 10%) with two decimals, in the workspace's number format. */
export function useRate(): (rate: number) => string {
  const locale = useWorkspaceLocale();
  return useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format,
    [locale]
  );
}

/**
 * The symbol the console prints before amounts (RD$, US$, $…), taken from the same formatter
 * as `useMoney` so a caption naming the currency matches the figures beside it.
 */
export function useCurrencySymbol(): string {
  const currency = useWorkspaceCurrency();
  const locale = useWorkspaceLocale();
  return useMemo(
    () =>
      createMoneyFormatters(locale, currency)
        .integer.formatToParts(0)
        .find((part) => part.type === "currency")?.value ?? currency,
    [locale, currency]
  );
}
