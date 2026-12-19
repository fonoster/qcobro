import type { ReactNode } from "react";
import { cn } from "@/lib/utils.js";

export interface Fact {
  label: string;
  /** Empty values (null, undefined, "") are left out. */
  value: ReactNode;
  /** Numbers, dates and identifiers. */
  mono?: boolean;
}

export interface SummaryCardProps {
  /** What matters most about the record. */
  children?: ReactNode;
  /** The small settings, on one line at the card's foot. */
  facts?: Fact[];
  /** Inside a drawer the card sits on the page background. */
  inset?: boolean;
}

/**
 * The first card of a detail view: the main information, and the small settings on one line
 * below it, as label and value, instead of a card each.
 *
 * @example <SummaryCard facts={[{ label: "Intentos por día", value: 1, mono: true }]}>…</SummaryCard>
 */
export function SummaryCard({ children, facts = [], inset }: SummaryCardProps) {
  const shown = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== "");
  return (
    <div
      className={cn(
        "divide-y divide-border rounded-card border border-border",
        inset ? "bg-bg" : "bg-surface"
      )}
    >
      {children}
      {shown.length > 0 && (
        <dl className="flex flex-wrap gap-x-8 gap-y-2 px-5 py-3.5 text-xs">
          {shown.map((f) => (
            <div key={f.label} className="flex min-w-0 gap-2">
              <dt className="shrink-0 text-fg-subtle">{f.label}</dt>
              <dd className={cn("min-w-0 break-words text-fg", f.mono && "font-mono")}>
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export interface LeadSplitProps {
  /** The narrow left side: one label, one large value, one caption. */
  lead: ReactNode;
  children: ReactNode;
}

/** A SummaryCard's body in two parts: a lead value on the left and the rest beside it. */
export function LeadSplit({ lead, children }: LeadSplitProps) {
  return (
    <div className="flex flex-col divide-y divide-border lg:flex-row lg:divide-x lg:divide-y-0">
      <div className="flex shrink-0 flex-col gap-2 p-5 lg:w-[270px]">{lead}</div>
      <div className="min-w-0 flex-1 px-5 py-5 lg:px-7">{children}</div>
    </div>
  );
}

/** A message as the person receives it: a label over a speech bubble. */
export function MessageBubble({
  label,
  aside,
  muted,
  live,
  children
}: {
  label: string;
  aside?: ReactNode;
  /** A placeholder rather than a real message. */
  muted?: boolean;
  /** Announce changes (a preview that updates). */
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-4 text-xs text-fg-subtle">
        <span>{label}</span>
        {aside && <span>{aside}</span>}
      </div>
      <div
        aria-live={live ? "polite" : undefined}
        className={cn(
          "whitespace-pre-wrap break-words rounded-[14px] rounded-tl-[4px] bg-elevated px-4 py-3 text-[15px] leading-normal",
          muted ? "text-fg-subtle" : "text-fg"
        )}
      >
        {children}
      </div>
    </div>
  );
}
