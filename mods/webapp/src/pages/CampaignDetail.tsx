import { useState } from "react";
import { useParams } from "react-router-dom";
import { Pause, Pencil, Play } from "lucide-react";
import {
  CampaignIcon,
  EventBusyIcon,
  FolderOpenIcon,
  HandshakeIcon,
  PaymentsIcon,
  ScheduleIcon,
  SmartToyIcon
} from "../components/icons.js";
import {
  campaignStatusTransitions,
  type CampaignPauseReason,
  type CampaignStatus
} from "@qcobro/common";
import { trpc } from "../lib/trpc.js";
import { useI18n } from "../lib/i18n.js";
import { Button } from "../components/ui/button.js";
import { Badge } from "../components/ui/badge.js";
import { DetailHeader } from "../components/detail-header.js";
import { Breadcrumb } from "../components/ui/breadcrumb.js";
import { DetailSection, RowList, type RowItem } from "../components/row-list.js";
import { LeadSplit, SummaryCard } from "../components/summary-card.js";
import { WeekSchedule } from "../components/campaigns/WeekSchedule.js";
import { RowActionsMenu } from "../components/ui/row-actions-menu.js";
import { CampaignAutopausedBanner } from "../components/CampaignAutopausedBanner.js";
import { useWorkspaceTimezone } from "../lib/useWorkspaceCurrency.js";
import { formatDmy, formatNextRun, nextRun, timeZoneCity, toYmd } from "../lib/campaignSchedule.js";
import { EditCampaignDrawer } from "../components/campaigns/CampaignFormDrawer.js";

type Translate = ReturnType<typeof useI18n>["t"];

const STATUS_ACTION: Record<CampaignStatus, string> = {
  ACTIVE: "campaigns.actions.activate",
  PAUSED: "campaigns.actions.pause",
  COMPLETED: "campaigns.actions.complete",
  ARCHIVED: "campaigns.actions.archive"
};

type Trigger = { id: string; type: string; config: Record<string, unknown> };

function num(triggers: Trigger[], type: string, key: string, fallback: number): number {
  const v = triggers.find((x) => x.type === type)?.config?.[key];
  return typeof v === "number" ? v : fallback;
}

/**
 * When the engine waits or stops contacting an account, in plain language. Trigger rows only
 * override the numbers (the engine's defaults otherwise), so the list is the same for every
 * campaign; a DNC_CHECK row adds the do-not-contact rule.
 */
function waitRules(triggers: Trigger[], t: Translate): RowItem[] {
  const rules: RowItem[] = [
    {
      key: "promise",
      icon: <HandshakeIcon />,
      title: t("campaigns.trigger.promise.name"),
      detail: t("campaigns.trigger.promise.rule").replace(
        "{n}",
        String(num(triggers, "PAYMENT_PROMISE", "suppressDays", 7))
      )
    },
    {
      key: "callback",
      icon: <ScheduleIcon />,
      title: t("campaigns.trigger.callback.name"),
      detail: t("campaigns.trigger.callback.rule").replace(
        "{n}",
        String(num(triggers, "CALLBACK_REQUESTED", "suppressHours", 24))
      )
    },
    {
      key: "intentMet",
      icon: <PaymentsIcon />,
      title: t("campaigns.trigger.intentMet.name"),
      detail: t("campaigns.trigger.intentMet.rule")
    }
  ];
  if (triggers.some((x) => x.type === "DNC_CHECK")) {
    rules.push({
      key: "dnc",
      icon: <EventBusyIcon />,
      title: t("campaigns.trigger.dnc.name"),
      detail: t("campaigns.trigger.dnc.rule")
    });
  }
  return rules;
}

export function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useI18n();
  const utils = trpc.useUtils();
  const timeZone = useWorkspaceTimezone();
  const [editing, setEditing] = useState(false);

  const query = trpc.campaigns.get.useQuery({ id: id! });
  const updateStatus = trpc.campaigns.updateStatus.useMutation({
    onSuccess: () => utils.campaigns.get.invalidate({ id: id! })
  });

  const c = query.data as
    | {
        id: string;
        name: string;
        status: CampaignStatus;
        pauseReason: CampaignPauseReason | null;
        startDate: string;
        endDate: string | null;
        daysOfWeek: number[];
        startTime: string;
        endTime: string;
        maxAttemptsPerAccount: number;
        maxAttemptsPerDay: number;
        agentTemplate: { id: string; name: string; type: string } | null;
        triggers: Trigger[];
        portfolios: { portfolio: { id: string; name: string } }[];
      }
    | undefined;

  const transitions = c ? campaignStatusTransitions[c.status] : [];
  const primary: CampaignStatus | undefined = transitions.includes("ACTIVE")
    ? "ACTIVE"
    : transitions.includes("PAUSED")
      ? "PAUSED"
      : undefined;
  const menuItems = transitions
    .filter((s) => s !== primary)
    .map((s) => ({
      label: t(STATUS_ACTION[s] as Parameters<typeof t>[0]),
      onClick: () => c && updateStatus.mutate({ id: c.id, status: s })
    }));

  const run = c && timeZone ? nextRun(c, timeZone) : null;
  const typeLabel = c?.agentTemplate
    ? t(`agents.type.${c.agentTemplate.type}` as Parameters<typeof t>[0])
    : undefined;
  const endYmd = c ? toYmd(c.endDate) : "";
  const runTitle = !run
    ? t("campaigns.detail.notScheduled")
    : run.kind === "now"
      ? t("campaigns.detail.running")
      : formatNextRun(run, t, language);
  const runCaption = [
    run?.kind === "now" ? t("campaigns.detail.runningUntil").replace("{time}", run.until) : null,
    timeZone ? t("campaigns.detail.tz").replace("{city}", timeZoneCity(timeZone)) : null
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb
        items={[{ label: t("campaigns.title"), href: "/campaigns" }, { label: c?.name ?? "…" }]}
      />

      <DetailHeader
        icon={<CampaignIcon />}
        title={c?.name ?? "…"}
        badge={
          c ? (
            <Badge variant="secondary" className="rounded-md px-2 py-0.5 text-xs">
              {t(`campaigns.status.${c.status}` as Parameters<typeof t>[0])}
            </Badge>
          ) : undefined
        }
        meta={typeLabel}
        actions={
          c ? (
            <>
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" />
                {t("campaigns.actions.edit")}
              </Button>
              {primary && (
                <Button
                  variant={primary === "ACTIVE" ? "default" : "secondary"}
                  onClick={() => updateStatus.mutate({ id: c.id, status: primary })}
                >
                  {primary === "ACTIVE" ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                  {t(STATUS_ACTION[primary] as Parameters<typeof t>[0])}
                </Button>
              )}
              {menuItems.length > 0 && <RowActionsMenu items={menuItems} />}
            </>
          ) : undefined
        }
      />

      {c?.pauseReason === "AUTO_ERROR_THRESHOLD" && <CampaignAutopausedBanner />}

      {c && (
        <>
          <SummaryCard
            facts={[
              {
                label: t("campaigns.detail.maxPerAccount"),
                value: c.maxAttemptsPerAccount,
                mono: true
              },
              { label: t("campaigns.detail.maxPerDay"), value: c.maxAttemptsPerDay, mono: true },
              {
                label: t("campaigns.detail.startDate"),
                value: formatDmy(toYmd(c.startDate)),
                mono: true
              },
              {
                label: t("campaigns.detail.endDate"),
                value: endYmd ? formatDmy(endYmd) : t("campaigns.detail.noEndDate"),
                mono: !!endYmd
              }
            ]}
          >
            <LeadSplit
              lead={
                <>
                  <span className="text-xs text-fg-subtle">{t("campaigns.detail.nextRun")}</span>
                  <span className="font-mono text-2xl leading-tight text-fg">{runTitle}</span>
                  <span className="text-xs text-fg-subtle">{runCaption}</span>
                </>
              }
            >
              <WeekSchedule days={c.daysOfWeek} startTime={c.startTime} endTime={c.endTime} />
            </LeadSplit>
          </SummaryCard>

          <DetailSection title={t("campaigns.detail.uses")}>
            <RowList
              rows={[
                ...(c.agentTemplate
                  ? [
                      {
                        key: c.agentTemplate.id,
                        icon: <SmartToyIcon />,
                        title: c.agentTemplate.name,
                        detail: t("campaigns.detail.agentOf").replace("{channel}", typeLabel ?? ""),
                        to: `/agent-templates/${c.agentTemplate.id}`
                      }
                    ]
                  : []),
                ...c.portfolios.map(({ portfolio }) => ({
                  key: portfolio.id,
                  icon: <FolderOpenIcon />,
                  title: portfolio.name,
                  detail: t("campaigns.detail.portfolio"),
                  to: `/portfolios/${portfolio.id}`
                }))
              ]}
            />
          </DetailSection>

          <DetailSection title={t("campaigns.detail.waits")}>
            <RowList rows={waitRules(c.triggers, t)} />
          </DetailSection>
        </>
      )}

      {editing && c && (
        <EditCampaignDrawer
          campaign={c}
          onClose={() => setEditing(false)}
          onSuccess={() => {
            setEditing(false);
            utils.campaigns.get.invalidate({ id: c.id });
            utils.campaigns.list.invalidate();
          }}
        />
      )}
    </div>
  );
}
