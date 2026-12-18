const DAY_MS = 24 * 60 * 60 * 1000;

/** A calendar date (`YYYY-MM-DD`) the way a Postgres DATE column is read: its UTC midnight. */
export const dateOnly = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * The mean of a portfolio's daily totals from `from` to `to`, both inclusive. A day without a
 * sync keeps the latest total before it; days before the first total, and days whose latest
 * total is unknown (null), are left out. Null when no day is known.
 *
 * `rows` are sorted by day and may start before `from`.
 */
export function averageAssignedPrincipal(
  rows: { day: Date; assignedPrincipal: number | null }[],
  from: Date,
  to: Date
): number | null {
  let next = 0;
  let current: number | null = null;
  let sum = 0;
  let days = 0;
  for (let day = from.getTime(); day <= to.getTime(); day += DAY_MS) {
    while (next < rows.length && rows[next].day.getTime() <= day) {
      current = rows[next++].assignedPrincipal;
    }
    if (current !== null) {
      sum += current;
      days++;
    }
  }
  return days > 0 ? sum / days : null;
}
