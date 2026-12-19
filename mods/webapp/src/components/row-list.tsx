import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils.js";
import { ChevronRightIcon } from "./icons.js";
import { IconTile } from "./ui/icon-tile.js";

/** A titled block of a detail view. Blocks stack in one column. */
export function DetailSection({
  title,
  aside,
  children
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-medium text-fg">{title}</h2>
        {aside && <span className="text-xs text-fg-subtle">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export interface RowItem {
  key: string;
  /** An icon, or a key's digit. */
  icon: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** The whole row links here, with a chevron at its end. */
  to?: string;
  /** Phones and identifiers as the title. */
  mono?: boolean;
}

/**
 * A bordered list of rows: icon tile, title and a muted line under it.
 *
 * @example <RowList rows={[{ key: "a", icon: <FolderOpenIcon />, title: "Cartera Norte", detail: "Cartera", to: "/portfolios/1" }]} />
 */
export function RowList({ rows, inset }: { rows: RowItem[]; inset?: boolean }) {
  return (
    <ul
      className={cn(
        // shrink-0: with its overflow hidden, a full drawer would squash the list and cut its rows.
        "shrink-0 divide-y divide-border overflow-hidden rounded-card border border-border",
        inset ? "bg-bg" : "bg-surface"
      )}
    >
      {rows.map((r) => {
        const body = (
          <>
            <IconTile size={36}>{r.icon}</IconTile>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn("break-words text-[13px] text-fg", r.mono && "font-mono")}>
                {r.title}
              </span>
              {r.detail && (
                <span className="text-xs leading-normal text-fg-subtle">{r.detail}</span>
              )}
            </span>
          </>
        );
        const layout = "flex items-center gap-3.5 px-5 py-3.5";
        return (
          <li key={r.key}>
            {r.to ? (
              <Link
                to={r.to}
                className={cn(
                  layout,
                  "hover:bg-elevated/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                )}
              >
                {body}
                <ChevronRightIcon className="h-[18px] w-[18px] shrink-0 text-fg-subtle" />
              </Link>
            ) : (
              <div className={layout}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
