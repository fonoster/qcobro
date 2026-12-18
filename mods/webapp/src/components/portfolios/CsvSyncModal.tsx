import { useRef, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import {
  csvColumn,
  parseCsv,
  type CsvError,
  type ParsedCsv,
  type PortfolioSyncResult,
  type SyncRejectedEntry,
  type SyncWarning
} from "@qcobro/common";
import { trpc } from "../../lib/trpc.js";
import { useI18n, type MessageId } from "../../lib/i18n.js";
import { cn } from "../../lib/utils.js";
import { Alert } from "../ui/alert.js";
import { Button } from "../ui/button.js";
import { Dialog } from "../ui/dialog.js";
import { ChoiceCardGroup } from "../ui/choice-cards.js";

export type MissingAccounts = "REMOVE" | "KEEP";

const MISSING: MissingAccounts[] = ["REMOVE", "KEEP"];
const LEFT = ["CAUGHT_UP", "PAID_OFF", "WRITTEN_OFF", "OTHER"] as const;
/** Lines of a list shown before "…and N more". */
const MAX_LINES = 10;
/** Rows named in one warning before the rest are left out. */
const MAX_ROWS = 5;

type T = (id: MessageId) => string;

/** Replaces each `{name}` in a message. */
function fill(text: string, values: Record<string, string | number | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    values[name] === undefined ? match : String(values[name])
  );
}

/** The `.one` or `.other` form of a message with a `{count}`. */
function plural(t: T, base: string, count: number, values: Record<string, string> = {}) {
  const id = `${base}.${count === 1 ? "one" : "other"}` as MessageId;
  return fill(t(id), { ...values, count: count.toLocaleString() });
}

/** A file error as the operator reads it. */
export function csvErrorText(t: T, error: CsvError): string {
  if (error.code === "UNKNOWN_COLUMN") {
    return fill(t("portfolios.csv.unknownColumn"), { name: error.column });
  }
  return fill(t(`portfolios.csv.error.${error.code}` as MessageId), { ...error });
}

/** The lines of a list, cut at MAX_LINES with "…and N more". */
function capped(t: T, lines: string[]): string[] {
  if (lines.length <= MAX_LINES) return lines;
  return [
    ...lines.slice(0, MAX_LINES),
    fill(t("portfolios.csv.errors.more"), { count: lines.length - MAX_LINES })
  ];
}

const ROW_CODES = ["REQUIRED", "INVALID_VALUE", "DUPLICATE"];
const WARNING_CODES = ["NO_CONTACT_DATA", "PRINCIPAL_ABOVE_BALANCE", "STATUS_NOT_CHANGED"];

/** A server error on one row, its field named by the CSV column the file used. */
function problemText(
  t: T,
  error: SyncRejectedEntry["errors"][number],
  columns: ParsedCsv["columns"]
): string {
  const column = csvColumn(error.field, columns);
  return ROW_CODES.includes(error.code)
    ? fill(t(`portfolios.csv.error.${error.code}` as MessageId), { column })
    : `${column}: ${error.message}`;
}

/** One line per warning; VALUE_DROPPED gets one per column. LARGE_REMOVAL is shown apart. */
function warningLines(
  t: T,
  warnings: SyncWarning[],
  csv: Pick<ParsedCsv, "rows" | "columns">
): string[] {
  const rowsOf = (indexes: number[]) => {
    const rows = indexes.map((i) => csv.rows[i] ?? i + 2);
    const shown = rows.slice(0, MAX_ROWS).join(", ") + (rows.length > MAX_ROWS ? ", …" : "");
    return plural(t, "portfolios.csv.review.rows", rows.length, { rows: shown });
  };
  return warnings.flatMap((w) => {
    if (w.code === "LARGE_REMOVAL") return [];
    if (w.code === "VALUE_DROPPED") {
      const byField = new Map<string, number[]>();
      for (const e of w.entries) {
        const field = e.field ?? "";
        byField.set(field, [...(byField.get(field) ?? []), e.index]);
      }
      return [...byField].map(([field, indexes]) =>
        plural(
          t,
          field === "phone"
            ? "portfolios.csv.error.VALUE_DROPPED.phone"
            : "portfolios.csv.error.VALUE_DROPPED",
          indexes.length,
          { column: csvColumn(field, csv.columns), rows: rowsOf(indexes) }
        )
      );
    }
    return [
      WARNING_CODES.includes(w.code)
        ? fill(t(`portfolios.csv.error.${w.code}` as MessageId), { count: w.count })
        : `${w.message}: ${w.count}`
    ];
  });
}

/** A failed `portfolios.sync` call as the operator reads it. */
export function callFailureText(
  t: T,
  error: {
    message: string;
    data?: { validation?: { fieldErrors: { field: string; code: string }[] } } | null;
  },
  columns: ParsedCsv["columns"]
): string {
  const fieldErrors = error.data?.validation?.fieldErrors ?? [];
  if (fieldErrors.some((e) => e.code === "EMPTY_REMOVE")) {
    return t("portfolios.csv.error.EMPTY_REMOVE");
  }
  const unusable = fieldErrors.filter((e) => e.code === "FIELD_UNUSABLE");
  if (unusable.length > 0) {
    return unusable
      .map((e) =>
        fill(t("portfolios.csv.error.FIELD_UNUSABLE"), { column: csvColumn(e.field, columns) })
      )
      .join("\n");
  }
  return error.message;
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <div className="mt-0.5 flex flex-col gap-0.5 opacity-80">
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

export type CsvSyncStep = "file" | "review" | "done";

/**
 * The import dialog's steps, drawn from props: pick a file and what happens to the accounts not
 * in it (1), review what a dry run says the import will change (2), and the result (3). File
 * errors (4) block step 1; a failed call (5) shows in step 2 with Importar disabled.
 */
export function CsvSyncDialog({
  portfolioName,
  step,
  fileName,
  csv,
  missing,
  review,
  result,
  callError,
  pending,
  onFile,
  onMissingChange,
  onReview,
  onBack,
  onImport,
  onClose,
  onDone
}: {
  portfolioName: string;
  step: CsvSyncStep;
  fileName: string;
  /** The parsed file; null before one is chosen. */
  csv: ParsedCsv | null;
  missing: MissingAccounts | null;
  /** The dry run's result, on step 2. */
  review: PortfolioSyncResult | null;
  /** The import's result, on step 3. */
  result: PortfolioSyncResult | null;
  /** The failed call's message, already translated. */
  callError: string | null;
  pending: boolean;
  onFile: (file: File) => void;
  onMissingChange: (missing: MissingAccounts) => void;
  onReview: () => void;
  onBack: () => void;
  onImport: () => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (step === "done" && result) {
    const a = result.accounts;
    const left = Object.values(a.left).reduce((sum, n) => sum + n, 0);
    const stats = [
      { label: t("portfolios.csv.created"), value: a.created },
      { label: t("portfolios.csv.updated"), value: a.updated },
      { label: t("portfolios.csv.unchanged"), value: a.unchanged },
      { label: t("portfolios.csv.left"), value: left },
      { label: t("portfolios.csv.total"), value: a.inPortfolio }
    ];
    const details: [string, React.ReactNode][] = [
      [t("portfolios.csv.modeRow"), missing ? t(`portfolios.csv.missing.${missing}.row`) : ""],
      [t("portfolios.csv.fileRow"), <span className="font-mono text-xs">{fileName}</span>]
    ];
    return (
      <Dialog
        open
        onClose={onDone}
        width={560}
        title={t("portfolios.csv.done")}
        subtitle={fill(t("portfolios.csv.doneSubtitle"), { name: portfolioName })}
        footer={<Button onClick={onDone}>{t("portfolios.csv.close")}</Button>}
      >
        <div className="grid grid-cols-5 gap-3 rounded-control bg-elevated px-[18px] py-4">
          {stats.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="font-mono text-[22px] font-medium leading-tight text-fg">
                {value.toLocaleString()}
              </span>
              <span className="text-xs text-fg-muted">{label}</span>
            </div>
          ))}
        </div>
        <dl className="flex flex-col gap-3">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 text-[13px]">
              <dt className="text-fg-muted">{label}</dt>
              <dd className="text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    );
  }

  if (step === "review") {
    const a = review?.accounts;
    const large = review?.warnings.some((w) => w.code === "LARGE_REMOVAL") ?? false;
    const notListed =
      a && missing === "REMOVE" && a.notListed > 0
        ? fill(t("portfolios.csv.review.notListed"), { count: a.notListed.toLocaleString() })
        : null;
    const rejected = (review?.rejected ?? []).filter((r) => r.list === "accounts");
    const rejectedLines = rejected.map((r) =>
      fill(t("portfolios.csv.review.rejectedRow"), {
        row: csv?.rows[r.index] ?? r.index + 2,
        id: r.externalId,
        problem: r.errors.map((e) => problemText(t, e, csv?.columns ?? {})).join("; ")
      })
    );
    const warnings = review && csv ? warningLines(t, review.warnings, csv) : [];
    return (
      <Dialog
        open
        onClose={onClose}
        width={560}
        title={t("portfolios.csv.reviewTitle")}
        subtitle={
          missing ? `${fileName} · ${t(`portfolios.csv.missing.${missing}.label`)}` : fileName
        }
        footer={
          <>
            <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
              {t("portfolios.csv.back")}
            </Button>
            <Button
              type="button"
              onClick={onImport}
              disabled={pending || !review || Boolean(callError)}
            >
              {pending ? t("portfolios.csv.importing") : t("portfolios.csv.import")}
            </Button>
          </>
        }
      >
        {callError && (
          <Alert variant="error" title={t("portfolios.csv.callFailed")}>
            <Lines lines={callError.split("\n")} />
          </Alert>
        )}
        {large && notListed && (
          <Alert
            variant="warning"
            title={notListed}
            description={t("portfolios.csv.error.LARGE_REMOVAL")}
          />
        )}
        {a && (
          <div className="flex flex-col gap-2 rounded-control bg-elevated px-[18px] py-4 text-[13px] text-fg">
            <p className="text-sm font-medium">
              {[
                plural(t, "portfolios.csv.review.created", a.created),
                plural(t, "portfolios.csv.review.updated", a.updated),
                plural(t, "portfolios.csv.review.returned", a.returned),
                plural(t, "portfolios.csv.review.unchanged", a.unchanged)
              ].join(" · ")}
            </p>
            <p>
              {fill(t("portfolios.csv.review.leaving"), {
                list: LEFT.map((s) => plural(t, `portfolios.csv.review.left.${s}`, a.left[s])).join(
                  " · "
                )
              })}
            </p>
            {notListed && !large && <p>{notListed}</p>}
          </div>
        )}
        {rejected.length > 0 && (
          <Alert
            variant="warning"
            title={plural(t, "portfolios.csv.review.rejected", rejected.length)}
          >
            <Lines lines={capped(t, rejectedLines)} />
          </Alert>
        )}
        {warnings.map((line) => (
          <Alert key={line} variant="warning" title={line} />
        ))}
      </Dialog>
    );
  }

  const fileErrors = csv?.errors ?? [];
  const accountCount = csv && fileErrors.length === 0 ? csv.accounts.length : 0;
  const canReview = accountCount > 0 && missing !== null && !pending;

  return (
    <Dialog
      open
      onClose={onClose}
      width={560}
      title={t("portfolios.csv.title")}
      subtitle={fill(t("portfolios.csv.subtitle"), { name: portfolioName })}
      confirmLabel={pending ? t("portfolios.csv.reviewing") : t("portfolios.csv.review")}
      confirmDisabled={!canReview}
      onConfirm={() => canReview && onReview()}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFile(file);
        }}
        className={cn(
          "flex items-center gap-3 rounded-control border bg-bg px-3.5 py-3",
          dragging ? "border-fg" : "border-border"
        )}
      >
        {fileName ? (
          <FileSpreadsheet className="h-[18px] w-[18px] shrink-0 text-fg" aria-hidden="true" />
        ) : (
          <Upload className="h-[18px] w-[18px] shrink-0 text-fg-muted" aria-hidden="true" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {fileName ? (
            <>
              <span className="truncate font-mono text-[13px] text-fg">{fileName}</span>
              {accountCount > 0 && (
                <span className="text-xs text-fg-muted">
                  {plural(t, "portfolios.recovery.accounts", accountCount)}
                </span>
              )}
            </>
          ) : (
            <>
              <span className="text-sm text-fg">{t("portfolios.csv.drop")}</span>
              <span className="text-xs text-fg-muted">{t("portfolios.csv.fileHint")}</span>
            </>
          )}
        </div>
        <Button variant="outline" onClick={() => fileRef.current?.click()}>
          {fileName ? t("portfolios.csv.change") : t("portfolios.csv.selectFile")}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {fileErrors.length > 0 && (
        <Alert variant="error" title={t("portfolios.csv.errors.title")}>
          <Lines
            lines={capped(
              t,
              fileErrors.map((e) => csvErrorText(t, e))
            )}
          />
        </Alert>
      )}

      <ChoiceCardGroup
        label={t("portfolios.csv.missing.label")}
        name="missingAccounts"
        vertical
        value={missing}
        onChange={onMissingChange}
        options={MISSING.map((m) => ({
          value: m,
          title: t(`portfolios.csv.missing.${m}.label`),
          description: t(`portfolios.csv.missing.${m}.description`)
        }))}
      />
    </Dialog>
  );
}

/**
 * Imports a CSV into a portfolio through `portfolios.sync`: "Revisar" sends it with `dryRun`,
 * "Importar" sends the same input without it.
 */
export function CsvSyncModal({
  portfolio,
  onClose,
  onSuccess
}: {
  portfolio: { id: string; name: string };
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState<CsvSyncStep>("file");
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [missing, setMissing] = useState<MissingAccounts | null>(null);
  const [review, setReview] = useState<PortfolioSyncResult | null>(null);
  const [result, setResult] = useState<PortfolioSyncResult | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  const onError = (err: Parameters<typeof callFailureText>[1]) => {
    setCallError(callFailureText(t, err, csv?.columns ?? {}));
    setStep("review");
  };
  const dryRun = trpc.portfolios.sync.useMutation({
    onSuccess: (data) => {
      setReview(data);
      setStep("review");
    },
    onError
  });
  const sync = trpc.portfolios.sync.useMutation({
    onSuccess: (data) => {
      setResult(data);
      setStep("done");
    },
    onError
  });

  function readFile(file: File) {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => setCsv(parseCsv(ev.target?.result as string));
    reader.readAsText(file);
  }

  const input = () => ({
    portfolioId: portfolio.id,
    missingAccounts: missing!,
    accounts: csv!.accounts
  });

  return (
    <CsvSyncDialog
      portfolioName={portfolio.name}
      step={step}
      fileName={fileName}
      csv={csv}
      missing={missing}
      review={review}
      result={result}
      callError={callError}
      pending={dryRun.isPending || sync.isPending}
      onFile={readFile}
      onMissingChange={setMissing}
      onReview={() => {
        setReview(null);
        setCallError(null);
        dryRun.mutate({ ...input(), dryRun: true });
      }}
      onBack={() => {
        setCallError(null);
        setStep("file");
      }}
      onImport={() => sync.mutate(input())}
      onClose={onClose}
      onDone={onSuccess}
    />
  );
}
