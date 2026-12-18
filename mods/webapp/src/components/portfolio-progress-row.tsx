import { cn } from "@/lib/utils.js";

export interface PortfolioProgressFigures {
  /** The formatted collection rate, or null when there is no principal to measure by. */
  rate: string | null;
  /** The rate as a fraction (0.0427 is 4.27%), for the bar. */
  fraction: number;
  /** The formatted amount collected in the period, with and without gestión. */
  collected: string;
  /**
   * Under the bar: why there is no rate when `rate` is null, or the days it is based on when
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
 * One portfolio in Progreso por cartera: its rate and what it collected, over a bar that stops
 * at 100% while the number doesn't. Without a rate, a sentence takes the bar's place.
 */
export function PortfolioProgressRow({ name, figures, className }: PortfolioProgressRowProps) {
  const barPct = figures ? Math.min(100, Math.max(0, figures.fraction * 100)) : 0;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="truncate text-fg-muted">{name}</span>
        {figures && (
          <span className="shrink-0 font-mono text-xs text-fg">
            {figures.rate ?? "—"} · {figures.collected}
          </span>
        )}
      </div>
      {figures && figures.rate !== null && (
        <div
          role="progressbar"
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={barPct}
          className="h-1.5 w-full rounded-full bg-elevated"
        >
          <div className="h-1.5 rounded-full bg-primary" style={{ width: `${barPct}%` }} />
        </div>
      )}
      {figures?.note && <p className="text-xs text-fg-muted">{figures.note}</p>}
    </div>
  );
}
