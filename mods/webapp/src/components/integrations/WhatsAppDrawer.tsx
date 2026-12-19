import { useState, type FormEvent } from "react";
import { Phone, Plus } from "lucide-react";
import type { WhatsAppIntegrationView } from "@qcobro/common";
import { trpc } from "../../lib/trpc.js";
import { useI18n } from "../../lib/i18n.js";
import { ChatIcon } from "../icons.js";
import { Badge } from "../ui/badge.js";
import { Button } from "../ui/button.js";
import { Drawer } from "../ui/drawer.js";
import { EmptyState } from "../ui/empty-state.js";
import { IconTile } from "../ui/icon-tile.js";
import { InputGroup } from "../ui/input.js";
import { RowActionsMenu } from "../ui/row-actions-menu.js";

const mono = "[&_input]:font-mono";
const box = "rounded-card border border-border bg-bg";

type Credentials = {
  wabaId: string;
  accessToken: string;
  verifyToken: string;
  defaultLanguage: string;
};

/** The credentials form's state and its save, for connecting and for editing. */
function useCredentials(current: WhatsAppIntegrationView | undefined, onSaved?: () => void) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const stored = !!current?.wabaId;
  const [values, setValues] = useState<Credentials>({
    wabaId: current?.wabaId ?? "",
    accessToken: "",
    verifyToken: current?.verifyToken ?? "",
    defaultLanguage: current?.defaultLanguage || "es_DO"
  });
  const upsert = trpc.whatsAppIntegration.upsert.useMutation({
    onSuccess: async () => {
      await utils.whatsAppIntegration.get.invalidate();
      onSaved?.();
    }
  });

  const v = {
    wabaId: values.wabaId.trim(),
    accessToken: values.accessToken.trim(),
    verifyToken: values.verifyToken.trim(),
    defaultLanguage: values.defaultLanguage.trim()
  };
  // A stored token is kept when the field is left blank; the first one is required.
  const complete =
    !!v.wabaId && !!v.verifyToken && !!v.defaultLanguage && (stored || !!v.accessToken);

  return {
    stored,
    values,
    set: (patch: Partial<Credentials>) => setValues((old) => ({ ...old, ...patch })),
    complete,
    saving: upsert.isPending,
    error: !upsert.error
      ? null
      : upsert.error.data?.code === "PRECONDITION_FAILED"
        ? t("integrations.waba.noCloak")
        : t("integrations.waba.error"),
    save: () => {
      if (!complete || upsert.isPending) return;
      upsert.mutate({ ...v, accessToken: v.accessToken || "KEEP" });
    }
  };
}

type CredentialsForm = ReturnType<typeof useCredentials>;

function CredentialFields({ form }: { form: CredentialsForm }) {
  const { t } = useI18n();
  return (
    <>
      <InputGroup
        id="w-wabaid"
        label={t("integrations.waba.wabaId")}
        className={mono}
        placeholder={t("integrations.waba.wabaIdPlaceholder")}
        value={form.values.wabaId}
        onChange={(e) => form.set({ wabaId: e.target.value })}
      />
      <InputGroup
        id="w-token"
        label={t(
          form.stored ? "integrations.waba.accessTokenConnected" : "integrations.waba.accessToken"
        )}
        type="password"
        autoComplete="off"
        className={mono}
        placeholder={form.stored ? undefined : t("integrations.waba.accessTokenPlaceholder")}
        value={form.values.accessToken}
        onChange={(e) => form.set({ accessToken: e.target.value })}
      />
      <InputGroup
        id="w-verify"
        label={t("integrations.waba.verifyToken")}
        className={mono}
        placeholder={t("integrations.waba.verifyTokenPlaceholder")}
        value={form.values.verifyToken}
        onChange={(e) => form.set({ verifyToken: e.target.value })}
      />
      <InputGroup
        id="w-lang"
        label={t("integrations.waba.defaultLanguage")}
        className={mono}
        placeholder="es_DO"
        value={form.values.defaultLanguage}
        onChange={(e) => form.set({ defaultLanguage: e.target.value })}
      />
    </>
  );
}

/** Space for Meta's Embedded Signup. Not available yet, so its button stays disabled. */
function MetaConnectCard() {
  const { t } = useI18n();
  return (
    <div className={`${box} flex flex-col gap-4 p-5`}>
      <div className="flex items-center gap-3.5">
        <IconTile>
          <ChatIcon />
        </IconTile>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-fg">{t("integrations.meta.title")}</h3>
            <Badge variant="secondary" className="rounded-md px-2 py-0.5 text-xs">
              {t("integrations.meta.soon")}
            </Badge>
          </div>
          <p className="text-[13px] text-fg-subtle">{t("integrations.meta.body")}</p>
        </div>
      </div>
      <Button type="button" variant="outline" className="self-start" disabled>
        {t("integrations.meta.action")}
      </Button>
    </div>
  );
}

function ConnectDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const form = useCredentials(undefined);
  return (
    <Drawer
      open
      onClose={onClose}
      width={560}
      title={t("integrations.connect.title")}
      subtitle={t("integrations.connect.subtitle")}
      confirmLabel={t(form.saving ? "integrations.connect.saving" : "integrations.connect.action")}
      confirmDisabled={!form.complete || form.saving}
      onSubmit={form.save}
      error={form.error}
    >
      <MetaConnectCard />
      <h3 className="text-sm font-medium text-fg">{t("integrations.manual.title")}</h3>
      <CredentialFields form={form} />
    </Drawer>
  );
}

function AddNumberForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [displayNumber, setDisplayNumber] = useState("");
  const [label, setLabel] = useState("");
  const add = trpc.whatsAppIntegration.addSender.useMutation({
    onSuccess: async () => {
      await utils.whatsAppIntegration.listSenders.invalidate();
      onDone();
    }
  });
  const complete = !!phoneNumberId.trim() && !!displayNumber.trim() && !!label.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!complete || add.isPending) return;
    add.mutate({
      phoneNumberId: phoneNumberId.trim(),
      displayNumber: displayNumber.trim(),
      label: label.trim()
    });
  }

  return (
    <form onSubmit={submit} className={`${box} flex flex-col gap-4 p-4`}>
      <InputGroup
        id="s-pnid"
        label={t("integrations.senders.phoneNumberId")}
        className={mono}
        placeholder={t("integrations.senders.phoneNumberIdPlaceholder")}
        value={phoneNumberId}
        onChange={(e) => setPhoneNumberId(e.target.value)}
        autoFocus
      />
      <InputGroup
        id="s-dn"
        label={t("integrations.senders.displayNumber")}
        className={mono}
        placeholder={t("integrations.senders.displayNumberPlaceholder")}
        value={displayNumber}
        onChange={(e) => setDisplayNumber(e.target.value)}
      />
      <InputGroup
        id="s-label"
        label={t("integrations.senders.label")}
        placeholder={t("integrations.senders.labelPlaceholder")}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />
      {add.isError && (
        <p role="alert" className="text-xs text-danger">
          {t("integrations.senders.addError")}
        </p>
      )}
      <div className="flex justify-end gap-2.5">
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!complete || add.isPending}>
          {t(add.isPending ? "integrations.senders.adding" : "integrations.senders.addShort")}
        </Button>
      </div>
    </form>
  );
}

function Numbers({ connected }: { connected: boolean }) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const senders = trpc.whatsAppIntegration.listSenders.useQuery();
  const remove = trpc.whatsAppIntegration.removeSender.useMutation({
    onSuccess: () => utils.whatsAppIntegration.listSenders.invalidate()
  });
  const [adding, setAdding] = useState(false);
  const numbers = senders.data ?? [];

  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-medium text-fg">{t("integrations.senders.section")}</h3>
          <p className="text-xs text-fg-subtle">{t("integrations.senders.subtitle")}</p>
        </div>
        {!adding && (
          <Button variant="outline" disabled={!connected} onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" />
            {t("integrations.senders.add")}
          </Button>
        )}
      </div>
      {adding && <AddNumberForm onDone={() => setAdding(false)} />}
      {numbers.length > 0 ? (
        <ul className={`${box} divide-y divide-border`}>
          {numbers.map((n) => (
            <li key={n.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-mono text-[13px] text-fg">{n.displayNumber}</span>
                <span className="truncate text-xs text-fg-subtle">{n.label}</span>
              </div>
              <RowActionsMenu
                items={[
                  {
                    label: t("integrations.senders.remove"),
                    variant: "destructive",
                    onClick: () => remove.mutate({ phoneNumberId: n.phoneNumberId })
                  }
                ]}
              />
            </li>
          ))}
        </ul>
      ) : (
        senders.isSuccess &&
        !adding && (
          <EmptyState
            icon={<Phone />}
            title={t("integrations.senders.emptyTitle")}
            body={t("integrations.senders.empty")}
          />
        )
      )}
      {remove.isError && (
        <p role="alert" className="text-xs text-danger">
          {t("integrations.senders.removeError")}
        </p>
      )}
    </section>
  );
}

function EditCredentials({
  integration,
  onDone
}: {
  integration: WhatsAppIntegrationView;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const form = useCredentials(integration, onDone);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.save();
      }}
      className={`${box} flex flex-col gap-4 p-4`}
    >
      <CredentialFields form={form} />
      {form.error && (
        <p role="alert" className="text-xs text-danger">
          {form.error}
        </p>
      )}
      <div className="flex justify-end gap-2.5">
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!form.complete || form.saving}>
          {t(form.saving ? "integrations.waba.saving" : "integrations.waba.save")}
        </Button>
      </div>
    </form>
  );
}

function Account({ integration }: { integration: WhatsAppIntegrationView }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const rows = [
    { label: t("integrations.waba.wabaId"), value: integration.wabaId, mono: true },
    { label: t("integrations.waba.accessToken"), value: t("integrations.waba.tokenStored") },
    { label: t("integrations.waba.verifyToken"), value: integration.verifyToken, mono: true },
    {
      label: t("integrations.waba.defaultLanguageShort"),
      value: integration.defaultLanguage,
      mono: true
    }
  ];
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-medium text-fg">{t("integrations.waba.account")}</h3>
        {!editing && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            {t("integrations.waba.edit")}
          </Button>
        )}
      </div>
      {editing ? (
        <EditCredentials integration={integration} onDone={() => setEditing(false)} />
      ) : (
        <dl className={`${box} flex flex-col gap-3 p-4 text-[13px]`}>
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4">
              <dt className="shrink-0 text-fg-subtle">{r.label}</dt>
              <dd className={`min-w-0 break-all text-right text-fg ${r.mono ? "font-mono" : ""}`}>
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/**
 * The workspace's WhatsApp Business integration: connects an account while there is none, and
 * then manages its numbers and credentials.
 */
export function WhatsAppDrawer({
  integration,
  onClose
}: {
  integration: WhatsAppIntegrationView;
  onClose: () => void;
}) {
  const { t } = useI18n();
  if (!integration.wabaId) return <ConnectDrawer onClose={onClose} />;
  return (
    <Drawer
      open
      onClose={onClose}
      width={560}
      title={t("integrations.waba.section")}
      subtitle={t(
        integration.connected ? "integrations.waba.connected" : "integrations.waba.check"
      )}
      footer={null}
    >
      {!integration.connected && (
        <p className="rounded-control bg-warning-soft px-3 py-2.5 text-[13px] text-warning">
          {t("integrations.waba.checkBody")}
        </p>
      )}
      <Numbers connected={integration.connected} />
      <Account integration={integration} />
    </Drawer>
  );
}
