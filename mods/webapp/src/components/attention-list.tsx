import { Link } from "react-router-dom";
import { ChevronRightIcon, type Icon } from "./icons.js";
import { IconTile } from "./ui/icon-tile.js";

export interface AttentionItem {
  icon: Icon;
  title: string;
  detail: string;
  /** Where the item is resolved, and the link's text. */
  to: string;
  action: string;
}

/** Requiere atención: what is waiting for someone, one row each, linking to where it is resolved. */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-surface">
      {items.map(({ icon: Icon, title, detail, to, action }) => (
        <li key={to} className="flex items-center gap-3.5 px-5 py-3.5">
          <IconTile size={36}>
            <Icon />
          </IconTile>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13px] text-fg">{title}</span>
            <span className="truncate text-xs text-fg-subtle">{detail}</span>
          </div>
          <Link
            to={to}
            className="flex shrink-0 items-center gap-1 text-[13px] text-fg-muted hover:text-fg"
          >
            {action}
            <ChevronRightIcon className="h-[18px] w-[18px] text-fg-subtle" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
