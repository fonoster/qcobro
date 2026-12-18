/** Overdue is derived, never stored: a PENDING promise whose due date has passed. */
export function isDue(p: { status: string; dueDate: string | Date }): boolean {
  return p.status === "PENDING" && new Date(p.dueDate).getTime() < Date.now();
}
