import { useState } from "react";
import { updateAccountInputSchema, type UpdateAccountInput } from "@qcobro/common";
import { useI18n } from "../../lib/i18n.js";
import { formatPhone } from "../../pages/gestionFormat.js";
import { Drawer } from "../ui/drawer.js";
import { InputGroup } from "../ui/input.js";
import { InfoNote } from "./InfoNote.js";

type ContactField = "fullName" | "phone" | "email";

export interface EditableAccount {
  portfolioId: string;
  externalId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  outstandingBalance: number;
  daysPastDue: number;
}

/**
 * Corrects one account's name, phone or email. Only the fields that changed are sent, an
 * emptied phone or email as `null`; with nothing changed, saving just closes the drawer.
 */
export function EditContactDrawer({
  account,
  money,
  isPending,
  error,
  onClose,
  onSave
}: {
  account: EditableAccount;
  /** The workspace's money formatter (`useMoney`). */
  money: (value: number) => string;
  isPending?: boolean;
  /** The failed save's message, already translated. */
  error?: string | null;
  onClose: () => void;
  onSave: (input: UpdateAccountInput) => void;
}) {
  const { t } = useI18n();
  const [initial] = useState<Record<ContactField, string>>({
    fullName: account.fullName,
    phone: formatPhone(account.phone) ?? "",
    email: account.email ?? ""
  });
  const [values, setValues] = useState(initial);
  const [invalid, setInvalid] = useState<Partial<Record<ContactField, boolean>>>({});

  function save() {
    if (isPending) return;
    const changed = (Object.keys(values) as ContactField[]).filter(
      (field) => values[field].trim() !== initial[field].trim()
    );
    if (changed.length === 0) return onClose();

    const parsed = updateAccountInputSchema.safeParse({
      portfolioId: account.portfolioId,
      externalId: account.externalId,
      ...Object.fromEntries(
        changed.map((field) => [
          field,
          field === "fullName" ? values.fullName : values[field].trim() || null
        ])
      )
    });
    if (parsed.success) return onSave(parsed.data);
    setInvalid(
      Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), true]))
    );
  }

  const field = (name: ContactField) => ({
    id: `contact-${name}`,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setInvalid((v) => ({ ...v, [name]: false }));
    }
  });

  return (
    <Drawer
      open
      onClose={onClose}
      title={t("portfolios.contact.edit")}
      subtitle={
        <span className="font-mono text-xs">{`${account.fullName} · ${account.externalId}`}</span>
      }
      confirmLabel={isPending ? t("common.saving") : t("portfolios.form.save")}
      confirmDisabled={isPending}
      onSubmit={save}
      error={error}
    >
      <dl className="grid grid-cols-2 gap-x-6">
        {[
          [t("portfolios.detail.col.balance"), money(account.outstandingBalance)],
          [t("portfolios.detail.col.dpd"), String(account.daysPastDue)]
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-fg-subtle">{label}</dt>
            <dd className="font-mono text-sm text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      <InputGroup
        label={t("auth.name")}
        placeholder="María González"
        error={invalid.fullName ? t("portfolios.form.nameRequired") : undefined}
        {...field("fullName")}
      />
      <InputGroup
        label={t("gestiones.detail.phone")}
        type="tel"
        placeholder={t("profile.field.phonePlaceholder")}
        error={invalid.phone ? t("portfolios.contact.phoneInvalid") : undefined}
        className="[&_input]:font-mono"
        {...field("phone")}
      />
      {/* Not type="email": the browser's own bubble would block the submit and hide our error. */}
      <InputGroup
        label={t("gestiones.detail.email")}
        inputMode="email"
        placeholder={t("members.field.emailPlaceholder")}
        error={invalid.email ? t("portfolios.contact.emailInvalid") : undefined}
        {...field("email")}
      />
      <InfoNote>{t("portfolios.contact.note")}</InfoNote>
    </Drawer>
  );
}
