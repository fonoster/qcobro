import { useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Pencil, RefreshCw } from "lucide-react";
import { CampaignIcon, SmartToyIcon } from "../components/icons.js";
import { calculateSmsSegments, normalizeForGsm7 } from "@qcobro/common";
import { trpc } from "../lib/trpc.js";
import { useI18n, type MessageId } from "../lib/i18n.js";
import { formatRelativeDate } from "../lib/relativeDate.js";
import { SAMPLE_ACCOUNT } from "../lib/sampleAccount.js";
import { useWorkspaceCurrency } from "../lib/useWorkspaceCurrency.js";
import { Button } from "../components/ui/button.js";
import { Badge } from "../components/ui/badge.js";
import { DetailHeader } from "../components/detail-header.js";
import { Breadcrumb } from "../components/ui/breadcrumb.js";
import { Tabs } from "../components/ui/tabs.js";
import { InputGroup } from "../components/ui/input.js";
import { CollapsibleText } from "../components/collapsible-text.js";
import { DetailSection, RowList, type RowItem } from "../components/row-list.js";
import { LeadSplit, MessageBubble, SummaryCard } from "../components/summary-card.js";
import { EditAgentTemplateModal, TYPE_ICON, type AgentType } from "./AgentTemplates.js";

type Config = Record<string, string | number | boolean | null>;

type FullTemplate = {
  id: string;
  name: string;
  type: AgentType;
  updatedAt: Date | string;
  voiceAiConfig: Config | null;
  voicePrerecordedConfig: Config | null;
  smsConfig: Config | null;
  emailConfig: Config | null;
  whatsAppConfig: Config | null;
  campaigns: { id: string; name: string; status: string }[];
};

export function AgentTemplateDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useI18n();
  const [tab, setTab] = useState("config");
  const [editing, setEditing] = useState(false);

  const query = trpc.agentTemplates.get.useQuery({ id: id! });
  const tmpl = query.data as FullTemplate | undefined;

  const { data: voices } = trpc.config.voices.useQuery();
  const [syncError, setSyncError] = useState(false);
  const sync = trpc.agentTemplates.sync.useMutation({
    onMutate: () => setSyncError(false),
    onSuccess: () => query.refetch(),
    onError: () => setSyncError(true)
  });

  const voiceCfg = tmpl?.voiceAiConfig ?? tmpl?.voicePrerecordedConfig ?? null;
  const synced = voiceCfg?.fonosterAppRef != null;
  // Only VOICE_AI agents sync to Fonoster (as AUTOPILOT apps). Pre-recorded and the
  // text channels are managed locally and have no per-agent sync.
  const syncsWithFonoster = tmpl?.type === "VOICE_AI";
  // A render-only preview exists for the channels whose message is fixed text.
  const hasPreview = tmpl?.type === "SMS" || tmpl?.type === "VOICE_PRERECORDED";

  const yesNo = (value: unknown) =>
    typeof value === "boolean" ? t(value ? "agents.detail.yes" : "agents.detail.no") : null;

  // The stored voice id, as its catalog entry. One outside the catalog reads as "Voz
  // personalizada", never as its raw id.
  const voiceEntry = voices?.find((v) => v.id === voiceCfg?.voice);
  const voiceName =
    voiceEntry?.name ?? (voiceCfg?.voice && voices ? t("agents.voice.custom") : "—");
  // The stored language code (e.g. "es-419") as its human-friendly label.
  const languageLabel = voiceCfg?.language
    ? (t(`agents.lang.${voiceCfg.language}` as MessageId) ?? String(voiceCfg.language))
    : null;
  const voiceCaption = [
    languageLabel,
    voiceEntry && t(`agents.gender.${voiceEntry.gender}` as MessageId)
  ]
    .filter(Boolean)
    .join(", ");

  const syncLabel = syncError
    ? t("agents.sync.error")
    : synced
      ? t("agents.sync.synced")
      : t("agents.sync.pending");

  const updated = tmpl
    ? t("agents.detail.updated").replace(
        "{when}",
        formatRelativeDate(tmpl.updatedAt, language).toLocaleLowerCase(language)
      )
    : "";

  /** The voice on the left and what it says on the right, as both voice channels show it. */
  const voiceLead = (message: ReactNode) => (
    <LeadSplit
      lead={
        <>
          <span className="text-xs text-fg-subtle">{t("agents.form.voice")}</span>
          <span className="text-2xl font-medium leading-tight text-fg">{voiceName}</span>
          <span className="text-xs text-fg-subtle">{voiceCaption}</span>
        </>
      }
    >
      {message}
    </LeadSplit>
  );

  /** What happens when nobody speaks, in one phrase. */
  function idlePhrase(c: Config) {
    if (!c.idleMessage) return null;
    const times = Number(c.idleMaxTimeoutCount ?? 0);
    return [
      `«${c.idleMessage}»`,
      c.idleTimeout && t("agents.detail.idleAfter").replace("{ms}", String(c.idleTimeout)),
      times > 0 && repeats(times)
    ]
      .filter(Boolean)
      .join(" ");
  }
  const repeats = (n: number) =>
    t(n === 1 ? "agents.detail.upToOnce" : "agents.detail.upToTimes").replace("{n}", String(n));

  /** The keys a person can press during a pre-recorded call. */
  function keyRows(c: Config): RowItem[] {
    const rows: RowItem[] = [];
    if (c.repeatDigit) {
      const times = Number(c.maxRepeats ?? 0);
      rows.push({
        key: "repeat",
        icon: String(c.repeatDigit),
        title: t("agents.detail.keyRepeat"),
        detail: [c.repeatMessage && `«${c.repeatMessage}»`, times > 0 && `(${repeats(times)})`]
          .filter(Boolean)
          .join(" ")
      });
    }
    if (c.optOutDigit) {
      rows.push({
        key: "optOut",
        icon: String(c.optOutDigit),
        title: t("agents.detail.keyOptOut"),
        detail: [c.optOutMessage, c.optOutConfirmationMessage]
          .filter(Boolean)
          .map((m) => `«${m}»`)
          .join(" → ")
      });
    }
    return rows;
  }

  /** The channel's first card: its message and its small settings. */
  function summary(tp: FullTemplate) {
    // Agents with a prompt show when they were updated beside it.
    const aside = prompt ? undefined : updated;
    if (tp.voiceAiConfig) {
      const c = tp.voiceAiConfig;
      return (
        <SummaryCard
          facts={[
            { label: t("agents.detail.allowUserBargeIn"), value: yesNo(c.allowUserBargeIn) },
            {
              label: t("agents.form.hangupOnMachineDetected"),
              value: yesNo(c.hangupOnMachineDetected)
            },
            { label: t("agents.detail.onSilence"), value: idlePhrase(c) }
          ]}
        >
          {voiceLead(
            <MessageBubble label={t("agents.form.firstMessage")} muted={!c.firstMessage}>
              {c.firstMessage || t("portfolios.reachOut.firstMessageNotSet")}
            </MessageBubble>
          )}
        </SummaryCard>
      );
    }
    if (tp.voicePrerecordedConfig) {
      const c = tp.voicePrerecordedConfig;
      return (
        <SummaryCard
          facts={[
            {
              label: t("agents.form.hangupOnMachineDetected"),
              value: yesNo(c.hangupOnMachineDetected)
            }
          ]}
        >
          {voiceLead(
            <MessageBubble label={t("agents.form.script")} aside={aside}>
              {c.script}
            </MessageBubble>
          )}
        </SummaryCard>
      );
    }
    if (tp.smsConfig) {
      const c = tp.smsConfig;
      return (
        <SummaryCard
          facts={[
            { label: t("agents.detail.senderId"), value: c.senderId, mono: true },
            { label: t("agents.form.normalizeGsm7"), value: yesNo(c.normalizeGsm7) }
          ]}
        >
          <div className="p-5">
            <MessageBubble label={t("agents.detail.message")} aside={aside}>
              {c.messageBody}
            </MessageBubble>
          </div>
        </SummaryCard>
      );
    }
    if (tp.emailConfig) {
      const c = tp.emailConfig;
      return (
        <SummaryCard
          facts={[{ label: t("agents.detail.maxReplies"), value: c.maxReplies, mono: true }]}
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-4 text-xs text-fg-subtle">
                <span>{t("agents.form.subject")}</span>
                {aside && <span>{aside}</span>}
              </div>
              <span className="text-[15px] font-medium text-fg">{c.subject}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-fg-muted">
              {c.messageBody}
            </p>
          </div>
        </SummaryCard>
      );
    }
    if (tp.whatsAppConfig) {
      const c = tp.whatsAppConfig;
      return (
        <SummaryCard
          facts={[
            { label: t("agents.detail.metaTemplate"), value: c.templateName, mono: true },
            { label: t("agents.detail.maxReplies"), value: c.maxReplies, mono: true }
          ]}
        >
          {c.messageBody && (
            <div className="p-5">
              <MessageBubble label={t("agents.form.firstMessage")} aside={aside}>
                {c.messageBody}
              </MessageBubble>
            </div>
          )}
        </SummaryCard>
      );
    }
    return null;
  }

  const prompt = String(
    tmpl?.voiceAiConfig?.systemPrompt ??
      tmpl?.emailConfig?.systemPrompt ??
      tmpl?.whatsAppConfig?.systemPrompt ??
      ""
  );

  /** What changes least first: the message, the prompt, and then who uses the agent. */
  function configBody(tp: FullTemplate) {
    const keys = tp.voicePrerecordedConfig ? keyRows(tp.voicePrerecordedConfig) : [];
    return (
      <div className="flex flex-col gap-5">
        {summary(tp)}
        {prompt && (
          <DetailSection title={t("agents.detail.instructions")} aside={updated}>
            <CollapsibleText>{prompt}</CollapsibleText>
          </DetailSection>
        )}
        {keys.length > 0 && (
          <DetailSection title={t("agents.detail.keys")}>
            <RowList rows={keys} />
          </DetailSection>
        )}
        <DetailSection title={t("agents.detail.campaigns")}>
          {tp.campaigns.length > 0 ? (
            <RowList
              rows={tp.campaigns.map((c) => ({
                key: c.id,
                icon: <CampaignIcon />,
                title: c.name,
                detail: t(`campaigns.status.${c.status}` as MessageId),
                to: `/campaigns/${c.id}`
              }))}
            />
          ) : (
            <p className="text-[13px] text-fg-subtle">{t("agents.detail.noCampaigns")}</p>
          )}
        </DetailSection>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Breadcrumb
        items={[
          { label: t("agents.title"), href: "/agent-templates" },
          { label: tmpl?.name ?? "…" }
        ]}
      />

      <DetailHeader
        icon={(tmpl && TYPE_ICON[tmpl.type]) ?? <SmartToyIcon />}
        title={tmpl?.name ?? "…"}
        badge={
          syncsWithFonoster && tmpl ? (
            <Badge variant={syncError ? "destructive" : "secondary"}>{syncLabel}</Badge>
          ) : undefined
        }
        meta={tmpl ? t(`agents.type.${tmpl.type}` as MessageId) : undefined}
        actions={
          tmpl ? (
            <>
              {syncsWithFonoster && (
                <Button
                  variant="ghost"
                  disabled={sync.isPending}
                  onClick={() => sync.mutate({ id: tmpl.id })}
                >
                  <RefreshCw className="h-4 w-4" />
                  {t("agents.sync.action")}
                </Button>
              )}
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" />
                {t("agents.actions.edit")}
              </Button>
            </>
          ) : undefined
        }
      />

      {tmpl &&
        (hasPreview ? (
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { id: "config", label: t("agents.detail.config"), content: configBody(tmpl) },
              {
                id: "preview",
                label: t("agents.tab.preview"),
                content: <PreviewTab template={tmpl} />
              }
            ]}
          />
        ) : (
          configBody(tmpl)
        ))}

      {editing && tmpl && (
        <EditAgentTemplateModal
          template={tmpl}
          onClose={() => setEditing(false)}
          onSuccess={() => setEditing(false)}
        />
      )}
    </div>
  );
}

type SampleAccount = { fullName: string; outstandingBalance: string; daysPastDue: string };

/**
 * "Vista previa" for the fixed-text channels (SMS, pre-recorded voice): renders the stored
 * message against an editable sample account through `agentTemplates.preview`. Sends nothing.
 */
function PreviewTab({ template }: { template: FullTemplate }) {
  const { t } = useI18n();
  const currency = useWorkspaceCurrency();
  const [draft, setDraft] = useState<SampleAccount>({
    fullName: SAMPLE_ACCOUNT.fullName,
    outstandingBalance: String(SAMPLE_ACCOUNT.outstandingBalance),
    daysPastDue: String(SAMPLE_ACCOUNT.daysPastDue)
  });
  const [account, setAccount] = useState<SampleAccount>(draft);

  const preview = trpc.agentTemplates.preview.useQuery(
    {
      agentTemplateId: template.id,
      account: {
        fullName: account.fullName.trim() || SAMPLE_ACCOUNT.fullName,
        outstandingBalance: Number(account.outstandingBalance) || 0,
        daysPastDue: Math.trunc(Number(account.daysPastDue)) || 0,
        currency
      }
    },
    { retry: false }
  );

  const rendered = preview.data?.rendered ?? "";
  const normalize = template.smsConfig?.normalizeGsm7 === true;
  const seg =
    template.type === "SMS" && rendered
      ? calculateSmsSegments(normalize ? normalizeForGsm7(rendered) : rendered)
      : null;
  function generate(e: FormEvent) {
    e.preventDefault();
    if (JSON.stringify(draft) === JSON.stringify(account)) preview.refetch();
    else setAccount(draft);
  }

  const field = (key: keyof SampleAccount, label: string, numeric = false) => (
    <InputGroup
      id={`preview-${key}`}
      label={label}
      type={numeric ? "number" : "text"}
      className={numeric ? "min-w-0 flex-1 [&_input]:font-mono" : "min-w-0 flex-1"}
      value={draft[key]}
      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <SummaryCard
        facts={[
          { label: t("agents.preview.segments"), value: seg?.segmentCount, mono: true },
          { label: t("agents.preview.characters"), value: seg?.characterCount, mono: true }
        ]}
      >
        <div className="p-5">
          <MessageBubble label={t("agents.preview.rendered")} live muted={!rendered}>
            {preview.isError
              ? t("agents.preview.error")
              : rendered || (preview.isFetching ? "…" : t("agents.preview.empty"))}
          </MessageBubble>
        </div>
      </SummaryCard>

      <DetailSection title={t("agents.preview.account")} aside={t("agents.preview.note")}>
        <form
          onSubmit={generate}
          className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5 lg:flex-row lg:items-end"
        >
          {field("fullName", t("agents.preview.name"))}
          {field(
            "outstandingBalance",
            t("agents.preview.balance").replace("{currency}", currency),
            true
          )}
          {field("daysPastDue", t("agents.preview.daysPastDue"), true)}
          <Button
            type="submit"
            variant="secondary"
            className="h-10 shrink-0"
            disabled={preview.isFetching}
          >
            <RefreshCw className="h-4 w-4" />
            {t("agents.preview.generate")}
          </Button>
        </form>
      </DetailSection>
    </div>
  );
}
