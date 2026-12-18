import { cn } from "@/lib/utils.js";

export interface PortfolioProgressFigures {
  /** The formatted collection rate, or null when there is no principal to measure by. */
  rate: string | null;
  /** The rate as a fraction (0.0427 is 4.27%), for the bar. */
  fraction: number;
  /** The formatted amount collected in the period, with and without gestión. */
  collected: string;
  /**
   * Under the name: why there is no rate when `rate` is null, or the days it is based on when
   * only some of the period's days are known.
   */
  note?: string;
}

export interface PortfolioProgressRowProps {
  name: string;
  /** Absent while the figures load: the row shows only the name. */
  figures?: PortfolioProgressFigures;
  className?: string;
}

/**
 * One portfolio in Progreso por cartera, as a full-width row: its name and note, a bar that stops
 * at 100% while the number doesn't, its rate and what it collected. Without a rate there is no bar.
 */
export function PortfolioProgressRow({ name, figures, className }: PortfolioProgressRowProps) {
  const barPct = figures ? Math.min(100, Math.max(0, figures.fraction * 100)) : 0;
  return (
    <div className={cn("flex min-h-[54px] items-center gap-5 px-5 py-2 text-[13px]", className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-fg">{name}</span>
        {figures?.note && <span className="text-xs text-fg-subtle">{figures.note}</span>}
      </div>
      {figures && (
        <>
          {figures.rate !== null && (
            <div
              role="progressbar"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={barPct}
              className="h-1.5 w-[430px] shrink rounded-full bg-elevated"
            >
              <div className="h-1.5 rounded-full bg-primary" style={{ width: `${barPct}%` }} />
            </div>
          )}
          <span className="w-20 shrink-0 text-right font-mono text-fg">{figures.rate ?? "—"}</span>
          <span className="w-[120px] shrink-0 text-right font-mono text-fg-subtle">
            {figures.collected}
          </span>
        </>
      )}
    </div>
  );
}
