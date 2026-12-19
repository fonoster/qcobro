import { useState } from "react";
import { trpc } from "../lib/trpc.js";
import { useI18n } from "../lib/i18n.js";
import { cn } from "@/lib/utils.js";
import { ChatIcon } from "../components/icons.js";
import { PageHeader } from "../components/page-header.js";
import { Button } from "../components/ui/button.js";
import { IconTile } from "../components/ui/icon-tile.js";
import { WhatsAppDrawer } from "../components/integrations/WhatsAppDrawer.js";

/** The workspace's integrations, one row each. Each opens its own drawer. */
export function Integrations() {
  const { t } = useI18n();
  const integration = trpc.whatsAppIntegration.get.useQuery();
  const senders = trpc.whatsAppIntegration.listSenders.useQuery();
  const [open, setOpen] = useState(false);

  const data = integration.data;
  const stored = !!data?.wabaId;
  const count = senders.data?.length;

  let detail = t("integrations.whatsapp.body");
  if (integration.isError) detail = t("integrations.whatsapp.loadError");
  else if (stored && !data.connected) detail = t("integrations.waba.checkBody");
  else if (stored && count !== undefined)
    detail = t(
      count === 1 ? "integrations.whatsapp.numberOne" : "integrations.whatsapp.numberOther"
    ).replace("{n}", String(count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("integrations.title")} description={t("integrations.subtitle")} />

      <ul className="flex flex-col gap-3">
        <li className="flex flex-wrap items-center gap-4 rounded-card border border-border bg-surface px-5 py-[18px]">
          <IconTile>
            <ChatIcon />
          </IconTile>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-sm font-medium text-fg">{t("integrations.waba.section")}</h2>
            <p className="text-[13px] text-fg-subtle">{detail}</p>
          </div>
          {stored && (
            <span className="flex items-center gap-2 text-[13px] text-fg">
              <span
                aria-hidden
                className={cn("h-2 w-2 rounded-full", data.connected ? "bg-primary" : "bg-warning")}
              />
              {t(data.connected ? "integrations.waba.connected" : "integrations.waba.check")}
            </span>
          )}
          {integration.isError ? (
            <Button variant="outline" onClick={() => integration.refetch()}>
              {t("common.retry")}
            </Button>
          ) : (
            <Button
              variant={stored ? "outline" : "default"}
              disabled={!data}
              onClick={() => setOpen(true)}
            >
              {t(stored ? "integrations.manage" : "integrations.connect.action")}
            </Button>
          )}
        </li>
      </ul>

      {open && data && <WhatsAppDrawer integration={data} onClose={() => setOpen(false)} />}
    </div>
  );
}
