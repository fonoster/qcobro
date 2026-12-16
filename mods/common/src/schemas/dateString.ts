import { z } from "zod";

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-13-01 and 2026-02-30). */
export function isCalendarDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(v);
}

export const dateString = z.string().refine(isCalendarDate, {
  error: (issue) => `invalid date "${String(issue.input)}" (use YYYY-MM-DD)`
});
