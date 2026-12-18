const DAY_MS = 24 * 60 * 60 * 1000;

/** A calendar date (`YYYY-MM-DD`) the way a Postgres DATE column is read: its UTC midnight. */
export const dateOnly = (date: string) => new Date(`${date}T00:00:00Z`);

/** A portfolio's daily totals over a period. */
export interface PeriodPrincipal {
  /** Mean of the known days' totals; null when no day is known. */
  average: number | null;
  /** The known days, `YYYY-MM-DD`. */
  knownDays: Set<string>;
  /** Days from `from` to `to`, both inclusive. */
  periodDays: number;
}

/**
 * A portfolio's daily totals from `from` to `to`, both inclusive. A day without a sync keeps
 * the latest total before it; days before the first total, and days whose latest total is
 * unknown (null), are left out.
 *
 * `rows` are sorted by day and may start before `from`.
 */
export function periodPrincipal(
  rows: { day: Date; assignedPrincipal: number | null }[],
  from: Date,
  to: Date
): PeriodPrincipal {
  let next = 0;
  let current: number | null = null;
  let sum = 0;
  let periodDays = 0;
  const knownDays = new Set<string>();
  for (let day = from.getTime(); day <= to.getTime(); day += DAY_MS) {
    periodDays++;
    while (next < rows.length && rows[next].day.getTime() <= day) {
      current = rows[next++].assignedPrincipal;
    }
    if (current !== null) {
      sum += current;
      knownDays.add(new Date(day).toISOString().slice(0, 10));
    }
  }
  return {
    average: knownDays.size > 0 ? sum / knownDays.size : null,
    knownDays,
    periodDays
  };
}
