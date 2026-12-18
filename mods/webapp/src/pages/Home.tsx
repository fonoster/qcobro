import { useState } from "react";
import { skipToken } from "@tanstack/react-query";
import {
  localDateString,
  recoveryPeriodRange,
  type ContactStatsPeriod,
  type RecoverySummary
} from "@qcobro/common";
import { trpc } from "../lib/trpc.js";
import { useAuth } from "../lib/auth.js";
import { isDue } from "../lib/paymentPromise.js";
import { useI18n, type MessageId } from "../lib/i18n.js";
import {
  useCurrencySymbol,
  useMoney,
  useRate,
  useWorkspaceTimezone
} from "../lib/useWorkspaceCurrency.js";
import { KpiCard } from "../components/kpi-card.js";
import {
  PortfolioProgressRow,
  type PortfolioProgressFigures
} from "../components/portfolio-progress-row.js";
import { PageHeader } from "../components/page-header.js";
import { SegmentedControl } from "../components/ui/segmented.js";
import { Input } from "../components/ui/input.js";
import { AttentionList, type AttentionItem } from "../components/attention-list.js";
import { QuickLinks, type QuickLink } from "../components/quick-links.js";
import {
  CallLogIcon,
  CampaignIcon,
  DatabaseIcon,
  EventBusyIcon,
  PauseCircleIcon,
  SmartToyIcon,
  UploadFileIcon
} from "../components/icons.js";

/** The page-level time filter. It drives Recuperado, Progreso por cartera and Contacto. */
const PANEL_PERIODS = ["today", "7d", "thisMonth", "custom"] as const;
type PanelPeriod = (typeof PANEL_PERIODS)[number];

/** The rolling windows `portfolios.contactStats` supports, in days. */
const CONTACT_WINDOWS: [ContactStatsPeriod, number][] = [
  ["24h", 1],
  ["7d", 7],
  ["14d", 14],
  ["28d", 28]
];

/** Names spelled out in an attention row before "N más". */
const MAX_NAMES = 3;

/** `YYYY-MM-DD` shifted by `days` (calendar arithmetic, no timezone involved). */
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Inclusive length in days of a `YYYY-MM-DD` range. */
function rangeDays(range: { from: string; to: string }): number {
  const ms = Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/**
 * The rolling contact window closest to the period. Contacto is computed over rolling windows
 * only, so a calendar period (Este mes, Personalizado) reads the nearest one and the card's
 * label names the window it actually shows.
 */
function contactWindowFor(days: number): ContactStatsPeriod {
  return CONTACT_WINDOWS.reduce((best, w) =>
    Math.abs(w[1] - days) < Math.abs(best[1] - days) ? w : best
  )[0];
}

export function Home() {
  const { workspace } = useAuth();
  const currencySymbol = useCurrencySymbol();
  const { t, language } = useI18n();
  const money = useMoney();
  const formatRate = useRate();
  const workspaces = trpc.workspaces.list.useQuery();
  const active =
    workspaces.data?.items.find((w) => w.accessKeyId === workspace) ?? workspaces.data?.items[0];
  const wsName = active?.name ?? "tu espacio";
  const timeZone = useWorkspaceTimezone();

  const [period, setPeriod] = useState<PanelPeriod>("thisMonth");
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);

  const today = timeZone ? localDateString(new Date(), timeZone) : undefined;
  const thisMonth = timeZone ? recoveryPeriodRange("thisMonth", timeZone) : undefined;
  const customRange = custom ?? thisMonth;
  const customInvalid = !!customRange && customRange.from > customRange.to;
  const range: { from: string; to: string } | undefined = !today
    ? undefined
    : period === "today"
      ? { from: today, to: today }
      : period === "7d"
        ? { from: addDays(today, -6), to: today }
        : period === "thisMonth"
          ? thisMonth
          : customInvalid
            ? undefined
            : customRange;

  // Contacto follows the filter through the nearest rolling window it supports.
  const contactWindow: ContactStatsPeriod =
    period === "today"
      ? "24h"
      : period === "7d"
        ? "7d"
        : range
          ? contactWindowFor(rangeDays(range))
          : "7d";

  const portfolios = trpc.portfolios.list.useQuery();
  const paused = trpc.campaigns.list.useQuery({ status: "PAUSED" });
  const promises = trpc.campaigns.paymentPromise.list.useQuery();
  const contactStats = trpc.portfolios.contactStats.useQuery({ period: contactWindow });

  const carteras = portfolios.data ?? [];
  // Recuperado and Progreso por cartera read the same period: the page's filter.
  const recovery = trpc.recovery.summary.useQuery(range ?? skipToken);
  const recoveryByPortfolio = trpc.useQueries((q) =>
    range ? carteras.map((p) => q.recovery.summary({ ...range, portfolioId: p.id })) : []
  );
  const activeAccounts = carteras.reduce((sum, p) => sum + p.accountCount, 0);
  const outstandingTotal = carteras.reduce((sum, p) => sum + (p.totalOutstandingBalance ?? 0), 0);
  // Promises carry no "met at" date, so this stays the all-time count of kept promises.
  const promisesKept = (promises.data ?? []).filter(
    (p) => (p as { status: string }).status === "MET"
  ).length;
  const cs = contactStats.data;
  // A window with no gestiones at all renders "—", never 0%: a zero denominator rendering as
  // 0% is the most common way a rate like this lies.
  const contactRateEmpty = !cs || cs.totalSends === 0;
  const contactRatePct = cs && cs.total > 0 ? Math.round((cs.contacted / cs.total) * 100) : 0;
  const contactRateValue = contactRateEmpty
    ? t("home.contactRate.emptyValue")
    : `${contactRatePct}%`;
  const contactRateSubtext = contactRateEmpty
    ? t("home.contactRate.empty")
    : t("home.contactRate.subline")
        .replace("{contacted}", String(cs?.contacted ?? 0))
        .replace("{total}", String(cs?.total ?? 0))
        .replace("{sends}", String(cs?.totalSends ?? 0));

  // "—" only when no payment at all is dated in the period; payments without a gestión still
  // show RD$ 0 next to them, so their line has a figure to qualify.
  const rs = recovery.data;
  const recoveredEmpty = !rs || (rs.count === 0 && rs.withoutGestionCount === 0);
  const recoveredValue = recoveredEmpty ? t("home.recovered.emptyValue") : money(rs.recovered);
  const recoveredSubtext = recoveredEmpty
    ? t("home.recovered.empty")
    : t(`home.recovered.subline.${rs.count === 1 ? "one" : "other"}`).replace(
        "{count}",
        rs.count.toLocaleString()
      );
  const recoveredDetail =
    rs && rs.withoutGestionCount > 0
      ? t(`home.recovered.withoutGestion.${rs.withoutGestionCount === 1 ? "one" : "other"}`)
          .replace("{amount}", money(rs.withoutGestion))
          .replace("{count}", rs.withoutGestionCount.toLocaleString())
      : undefined;

  // A cartera's row: what it collected in the period, with and without gestión, and its
  // collection rate from the server. Only the name until the figures arrive.
  const progressFigures = (summary?: RecoverySummary): PortfolioProgressFigures | undefined => {
    if (!summary) return undefined;
    const collected = money(summary.recovered + summary.withoutGestion);
    const rate = summary.collectionRate;
    if (rate === null) {
      const missing = summary.accountsWithoutPrincipal ?? 0;
      return {
        rate: null,
        fraction: 0,
        collected,
        note:
          missing > 0
            ? t(`home.progress.missingPrincipal.${missing === 1 ? "one" : "other"}`).replace(
                "{count}",
                missing.toLocaleString()
              )
            : t("home.progress.noPrincipal")
      };
    }
    const known = summary.knownDays ?? 0;
    const total = summary.periodDays ?? 0;
    return {
      rate: formatRate(rate),
      fraction: rate,
      collected,
      note:
        known > 0 && known < total
          ? t("home.progress.partialDays")
              .replace("{known}", known.toLocaleString())
              .replace("{total}", total.toLocaleString())
          : undefined
    };
  };

  const shortDate = (date: string) =>
    new Intl.DateTimeFormat(language, { day: "numeric", month: "short", timeZone: "UTC" }).format(
      new Date(`${date}T00:00:00Z`)
    );
  const periodInline =
    period === "custom"
      ? customRange
        ? `${shortDate(customRange.from)} – ${shortDate(customRange.to)}`
        : ""
      : t(`home.period.inline.${period}` as MessageId);

  const kpis: {
    label: string;
    value: string;
    meta: string;
    detail?: string;
  }[] = [
    {
      label: t("home.kpi.pendingBalance"),
      value: money(Math.trunc(outstandingTotal)),
      meta: t(`home.kpi.pendingBalanceMeta.${activeAccounts === 1 ? "one" : "other"}`).replace(
        "{count}",
        activeAccounts.toLocaleString()
      )
    },
    {
      label: t("home.kpi.recovered"),
      value: recoveredValue,
      meta: recoveredSubtext,
      detail: recoveredDetail
    },
    {
      label: `${t("home.kpi.contactRate")} · ${t(`home.contactRate.window.${contactWindow}` as MessageId)}`,
      value: contactRateValue,
      meta: contactRateSubtext
    },
    {
      label: t("home.kpi.promisesKept"),
      value: promisesKept.toLocaleString(),
      meta: t("home.kpi.promisesKeptMeta")
    }
  ];

  const quickLinks: QuickLink[] = [
    {
      to: "/campaigns?new=1",
      label: t("home.quickLinks.newCampaign"),
      icon: CampaignIcon,
      accentClassName: "bg-accent-violet text-accent-violet-fg"
    },
    {
      to: "/portfolios?import=1",
      label: t("home.quickLinks.importCsv"),
      icon: UploadFileIcon,
      accentClassName: "bg-accent-teal text-accent-teal-fg"
    },
    {
      to: "/agent-templates?new=1",
      label: t("home.quickLinks.newAgent"),
      icon: SmartToyIcon,
      accentClassName: "bg-accent-plum text-accent-plum-fg"
    },
    {
      to: "/gestiones",
      label: t("nav.gestiones"),
      icon: CallLogIcon,
      accentClassName: "bg-accent-blue text-accent-blue-fg"
    }
  ];

  // "A, B y C", or "A, B, C y 4 más".
  const listNames = (names: string[]) => {
    const shown = names.slice(0, MAX_NAMES);
    const rest = names.length - shown.length;
    if (rest > 0) shown.push(t("home.attention.more").replace("{count}", rest.toLocaleString()));
    return new Intl.ListFormat(language, { type: "conjunction" }).format(shown);
  };
  const counted = (id: string, count: number) =>
    t(`home.attention.${id}.${count === 1 ? "one" : "other"}` as MessageId).replace(
      "{count}",
      count.toLocaleString()
    );

  const attention: AttentionItem[] = [];
  const overdue = (
    (promises.data ?? []) as { status: string; dueDate: string; amount: number | null }[]
  ).filter(isDue);
  if (overdue.length > 0) {
    attention.push({
      icon: EventBusyIcon,
      title: counted("promises", overdue.length),
      detail: t("home.attention.promises.detail").replace(
        "{amount}",
        money(overdue.reduce((sum, p) => sum + (p.amount ?? 0), 0))
      ),
      to: "/payment-promises?status=DUE",
      action: t("home.attention.promises.action")
    });
  }
  const pausedNames = ((paused.data ?? []) as { name: string }[]).map((c) => c.name);
  if (pausedNames.length > 0) {
    attention.push({
      icon: PauseCircleIcon,
      title: counted("campaigns", pausedNames.length),
      detail: listNames(pausedNames),
      to: "/campaigns?status=PAUSED",
      action: t("home.attention.campaigns.action")
    });
  }
  // Portfolios whose rate can't be computed because some active account has no principal.
  const blocked = carteras.flatMap((p, i) => {
    const summary = recoveryByPortfolio[i]?.data;
    const missing = summary?.accountsWithoutPrincipal ?? 0;
    return summary && summary.collectionRate === null && missing > 0
      ? [{ id: p.id, name: p.name, missing }]
      : [];
  });
  if (blocked.length > 0) {
    const plural = blocked.length === 1 ? "one" : "other";
    attention.push({
      icon: DatabaseIcon,
      title: counted(
        "principal",
        blocked.reduce((sum, p) => sum + p.missing, 0)
      ),
      detail: t(`home.attention.principal.detail.${plural}`).replace(
        "{names}",
        listNames(blocked.map((p) => p.name))
      ),
      to: blocked.length === 1 ? `/portfolios/${blocked[0]!.id}` : "/portfolios",
      action: t(`home.attention.principal.action.${plural}`)
    });
  }

  const selectPeriod = (next: PanelPeriod) => {
    if (next === "custom" && !custom && thisMonth) setCustom(thisMonth);
    setPeriod(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("home.title")}
        description={t("home.subtitle")
          .replace("{name}", wsName)
          .replace("{currency}", currencySymbol)}
        actions={
          <>
            {period === "custom" && customRange && (
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  aria-label={t("home.period.from")}
                  className="h-9 w-[150px] font-mono text-xs"
                  value={customRange.from}
                  max={today}
                  invalid={customInvalid}
                  onChange={(e) =>
                    e.target.value && setCustom({ ...customRange, from: e.target.value })
                  }
                />
                <span className="text-fg-subtle">–</span>
                <Input
                  type="date"
                  aria-label={t("home.period.to")}
                  className="h-9 w-[150px] font-mono text-xs"
                  value={customRange.to}
                  max={today}
                  invalid={customInvalid}
                  onChange={(e) =>
                    e.target.value && setCustom({ ...customRange, to: e.target.value })
                  }
                />
              </div>
            )}
            <SegmentedControl
              aria-label={t("home.period.ariaLabel")}
              value={period}
              onChange={selectPeriod}
              options={PANEL_PERIODS.map((p) => ({
                value: p,
                label: t(`home.period.${p}` as MessageId)
              }))}
            />
          </>
        }
      />

      <div className="grid grid-cols-4 gap-4">
        {kpis.map((k) => (
          <KpiCard
            key={k.label}
            className="gap-2.5 rounded-xl px-[18px] py-4 shadow-none"
            label={k.label}
            value={k.value}
            subtext={k.meta}
            detail={k.detail}
            notesUnderValue
          />
        ))}
      </div>

      <section aria-labelledby="home-quick-links" className="flex flex-col gap-3">
        <h2 id="home-quick-links" className="text-sm font-medium text-fg">
          {t("home.quickLinks.title")}
        </h2>
        <QuickLinks links={quickLinks} />
      </section>

      {attention.length > 0 && (
        <section aria-labelledby="home-attention" className="flex flex-col gap-3">
          <h2 id="home-attention" className="text-sm font-medium text-fg">
            {t("home.attention.title")}
          </h2>
          <AttentionList items={attention} />
        </section>
      )}

      <section
        aria-labelledby="home-progress-by-portfolio"
        className="divide-y divide-border rounded-card border border-border bg-surface"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex flex-col gap-[3px]">
            <h2 id="home-progress-by-portfolio" className="text-sm font-medium text-fg">
              {t("home.progressTitle")}
            </h2>
            <p className="text-xs text-fg-subtle">{t("home.progress.caption")}</p>
          </div>
          <span className="shrink-0 text-xs text-fg-subtle">{periodInline}</span>
        </div>
        {carteras.length === 0 ? (
          <p className="px-5 py-6 text-[13px] text-fg-subtle">{t("home.noPortfolios")}</p>
        ) : (
          carteras.map((p, i) => (
            <PortfolioProgressRow
              key={p.id}
              name={p.name}
              figures={progressFigures(recoveryByPortfolio[i]?.data)}
            />
          ))
        )}
      </section>
    </div>
  );
}
