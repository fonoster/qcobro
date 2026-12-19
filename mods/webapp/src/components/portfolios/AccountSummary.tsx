import { useI18n, type MessageId } from "../../lib/i18n.js";
import { formatRelativeDate } from "../../lib/relativeDate.js";
import { useMoney } from "../../lib/useWorkspaceCurrency.js";
import { formatPhone } from "../../pages/gestionFormat.js";
import { CallIcon, CallLogIcon, EventRepeatIcon, MailIcon, PaymentsIcon } from "../icons.js";
import { DetailSection, RowList, type RowItem } from "../row-list.js";
import { SummaryCard } from "../summary-card.js";

export interface AccountFacts {
  outstandingBalance: number;
  daysPastDue: number | null;
  missedInstallments: number | null;
  lastPaymentDate: Date | string | null;
  lastPaymentAmount: number | null;
  lastContactedAt: Date | string | null;
  installmentAmount: number | null;
  installmentFrequency: string | null;
  totalInstallments: number | null;
  phone: string | null;
  email: string | null;
}

/** The frequencies with a translation; a client's own word shows as it came. */
const FREQUENCIES = ["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"];

/** What an operator needs before contacting a person: the debt, what happened last, and how to reach them. */
export function AccountSummary({ account: a }: { account: AccountFacts }) {
  const { t, language } = useI18n();
  const money = useMoney();

  // A payment's date is a day, stored as midnight UTC.
  const day = (date: Date | string) =>
    new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    }).format(new Date(date));

  const history: RowItem[] = [
    {
      key: "payment",
      icon: <PaymentsIcon />,
      title: t("portfolios.account.lastPayment"),
      detail: a.lastPaymentDate
        ? [a.lastPaymentAmount != null && money(a.lastPaymentAmount), day(a.lastPaymentDate)]
            .filter(Boolean)
            .join(" · ")
        : t("portfolios.account.noPayment")
    },
    {
      key: "gestion",
      icon: <CallLogIcon />,
      title: t("portfolios.account.lastGestion"),
      detail: a.lastContactedAt
        ? formatRelativeDate(a.lastContactedAt, language)
        : t("portfolios.account.noGestion")
    }
  ];
  if (a.installmentAmount) {
    const f = a.installmentFrequency?.trim();
    const frequency =
      f && FREQUENCIES.includes(f.toUpperCase())
        ? t(`portfolios.account.frequency.${f.toUpperCase()}` as MessageId)
        : f;
    history.push({
      key: "installments",
      icon: <EventRepeatIcon />,
      title: t("portfolios.account.installments"),
      detail: [
        [money(a.installmentAmount), frequency].filter(Boolean).join(" "),
        a.totalInstallments &&
          t("portfolios.account.installmentCount").replace("{n}", String(a.totalInstallments))
      ]
        .filter(Boolean)
        .join(" · ")
    });
  }

  return (
    <>
      <SummaryCard
        inset
        facts={[
          { label: t("portfolios.detail.col.dpd"), value: a.daysPastDue ?? "—", mono: true },
          {
            label: t("portfolios.account.missedInstallments"),
            value: a.missedInstallments ?? "—",
            mono: true
          }
        ]}
      >
        <div className="flex flex-col gap-2 p-5">
          <span className="text-xs text-fg-subtle">{t("portfolios.account.balance")}</span>
          <span className="font-mono text-[28px] leading-tight text-fg">
            {money(a.outstandingBalance)}
          </span>
        </div>
      </SummaryCard>
      <RowList inset rows={history} />
      <DetailSection title={t("portfolios.account.contact")}>
        <RowList
          inset
          rows={[
            {
              key: "phone",
              icon: <CallIcon />,
              title: formatPhone(a.phone) ?? "—",
              detail: t("gestiones.detail.phone"),
              mono: true
            },
            {
              key: "email",
              icon: <MailIcon />,
              title: a.email || "—",
              detail: t("gestiones.detail.email")
            }
          ]}
        />
      </DetailSection>
    </>
  );
}
