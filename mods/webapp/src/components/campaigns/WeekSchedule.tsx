import { cn } from "@/lib/utils.js";
import { useI18n, type MessageId } from "../../lib/i18n.js";
import { ALL_DAYS, humanizeDays } from "../../lib/campaignDays.js";

const DAY_MINUTES = 24 * 60;

/** How far "HH:mm" is through the day, 0 to 100. */
function percent(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return ((h * 60 + m) / DAY_MINUTES) * 100;
}

export interface WeekScheduleProps {
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  days: number[];
  /** "HH:mm". */
  startTime: string;
  endTime: string;
}

/** When a campaign runs, read-only: its days as letters and its hours as a bar of the day. */
export function WeekSchedule({ days, startTime, endTime }: WeekScheduleProps) {
  const { t } = useI18n();
  const left = percent(startTime);
  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:gap-12">
      <div className="flex shrink-0 flex-col gap-3">
        <span className="text-xs text-fg-subtle">{t("campaigns.detail.days")}</span>
        <div role="img" aria-label={humanizeDays(days, t)} className="flex gap-2">
          {ALL_DAYS.map((d) => (
            <span
              key={d}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg border font-mono text-[13px]",
                days.includes(d) ? "border-fg bg-elevated text-fg" : "border-border text-fg-subtle"
              )}
            >
              {t(`campaigns.dayLetter.${d}` as MessageId)}
            </span>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs text-fg-subtle">{t("campaigns.detail.schedule")}</span>
          <span className="font-mono text-[13px] text-fg">{`${startTime} – ${endTime}`}</span>
        </div>
        <div aria-hidden className="flex flex-col gap-2">
          <div className="relative h-2.5 overflow-hidden rounded-full bg-elevated">
            <div
              className="absolute inset-y-0 rounded-full bg-accent-violet-fg"
              style={{ left: `${left}%`, width: `${Math.max(0, percent(endTime) - left)}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[11px] text-fg-subtle">
            {["00:00", "06:00", "12:00", "18:00", "24:00"].map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
