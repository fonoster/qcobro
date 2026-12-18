import { useState } from "react";
import {
  EXIT_REASONS,
  localDateString,
  type ExitReasonInput,
  type PortfolioSyncInput
} from "@qcobro/common";
import { useI18n } from "../../lib/i18n.js";
import { ChoiceCardGroup } from "../ui/choice-cards.js";
import { Dialog } from "../ui/dialog.js";
import { InputGroup } from "../ui/input.js";
import { InfoNote } from "./InfoNote.js";

export interface RemovableAccount {
  externalId: string;
  fullName: string;
  missedInstallments: number;
  termsAmount: number;
}

/** The `portfolios.sync` entries a removal sends; the page adds the portfolio and KEEP. */
export type RemoveAccountCall = Pick<PortfolioSyncInput, "accounts" | "recentPayments">;

/**
 * Takes one account out of its portfolio with a reason. Al día and Saldada also record a payment
 * of installments × amount, prefilled from the account, dated today in the workspace's timezone.
 * The payment's id is made when the dialog opens, so a retry sends the same payment again.
 */
export function RemoveAccountDialog({
  account,
  portfolioName,
  money,
  currency,
  timeZone,
  isPending,
  error,
  onClose,
  onRemove
}: {
  account: RemovableAccount;
  portfolioName: string;
  /** The workspace's money formatter (`useMoney`) and its symbol (`useCurrencySymbol`). */
  money: (value: number) => string;
  currency: string;
  /** The workspace's timezone; a paid removal can't be confirmed until it has loaded. */
  timeZone: string | undefined;
  isPending?: boolean;
  /** The failed removal's message, already translated. */
  error?: string | null;
  onClose: () => void;
  onRemove: (call: RemoveAccountCall) => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState<ExitReasonInput | null>(null);
  const [paymentId] = useState(() => `console-${crypto.randomUUID()}`);
  // A stored 0 means "unknown" here, so the field starts empty instead of with a wrong value.
  const [installments, setInstallments] = useState(String(account.missedInstallments || ""));
  const [amount, setAmount] = useState(String(account.termsAmount || ""));
  const [submitted, setSubmitted] = useState(false);

  const paid = reason === "CAUGHT_UP" || reason === "PAID_OFF";
  const missedInstallments = Number(installments);
  const termsAmount = Number(amount);
  const installmentsOk = Number.isInteger(missedInstallments) && missedInstallments > 0;
  const amountOk = termsAmount > 0;

  function remove() {
    if (!reason || isPending) return;
    setSubmitted(true);
    const accounts = [{ externalId: account.externalId, status: reason }];
    if (!paid) return onRemove({ accounts });
    if (!installmentsOk || !amountOk || !timeZone) return;
    onRemove({
      accounts,
      recentPayments: [
        {
          externalId: account.externalId,
          paymentId,
          date: localDateString(new Date(), timeZone),
          amount: missedInstallments * termsAmount
        }
      ]
    });
  }

  const reasonTitle = (r: ExitReasonInput) =>
    r === "CAUGHT_UP" || r === "PAID_OFF"
      ? t(`portfolios.recovery.list.kind.${r}`)
      : t(`portfolios.remove.reason.${r}`);

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("portfolios.remove.title").replace("{name}", () => account.fullName)}
      subtitle={
        <span className="font-mono text-xs">{`${account.externalId} · ${portfolioName}`}</span>
      }
      confirmLabel={isPending ? t("portfolios.remove.removing") : t("portfolios.remove.confirm")}
      confirmVariant="destructive"
      confirmDisabled={!reason || isPending || (paid && !timeZone)}
      onSubmit={remove}
      error={error}
    >
      <ChoiceCardGroup
        label={t("portfolios.remove.reason")}
        vertical
        value={reason}
        onChange={setReason}
        options={EXIT_REASONS.map((r) => ({
          value: r,
          title: reasonTitle(r),
          description: t(`portfolios.remove.reason.${r}.description`)
        }))}
      />
      {paid && (
        <>
          {/* step="any": a fraction gets our error under the field, not the browser's bubble. */}
          <div className="grid grid-cols-2 items-start gap-4">
            <InputGroup
              id="remove-installments"
              label={t("portfolios.remove.installments")}
              type="number"
              step="any"
              placeholder="3"
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
              error={
                submitted && !installmentsOk
                  ? t("portfolios.remove.installmentsInvalid")
                  : undefined
              }
              className="[&_input]:font-mono"
            />
            <InputGroup
              id="remove-amount"
              label={t("portfolios.remove.amount").replace("{currency}", () => currency)}
              type="number"
              step="any"
              placeholder="4200"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              error={submitted && !amountOk ? t("portfolios.remove.amountInvalid") : undefined}
              className="[&_input]:font-mono"
            />
          </div>
          <div className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-fg-subtle">{t("portfolios.remove.total")}</span>
            <span className="font-mono text-fg">
              {installmentsOk && amountOk ? money(missedInstallments * termsAmount) : "—"}
            </span>
          </div>
        </>
      )}
      <InfoNote>{t("portfolios.remove.note")}</InfoNote>
    </Dialog>
  );
}
