import { Link } from "react-router-dom";
import { cn } from "@/lib/utils.js";
import type { Icon } from "./icons.js";

export type QuickLink = {
  label: string;
  icon: Icon;
  /** The tile's accent pair, e.g. "bg-accent-violet text-accent-violet-fg". */
  accentClassName: string;
} & (
  | { to: string; onClick?: never }
  /** For a flow that opens on the same page. */
  | { onClick: () => void; to?: never }
);

/**
 * A titled row of quick links: colored tiles with their icon repeated large and faint behind.
 * A tile is a link, or a button when it has `onClick`. `id` names the section's heading.
 */
export function QuickLinks({
  id,
  title,
  links
}: {
  id: string;
  title: string;
  links: QuickLink[];
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-sm font-medium text-fg">
        {title}
      </h2>
      <div className="grid auto-cols-fr grid-flow-col gap-4">
        {links.map(({ to, onClick, label, icon: Icon, accentClassName }) => {
          const className = cn(
            "relative flex h-[92px] cursor-pointer flex-col items-start justify-between overflow-hidden rounded-card p-4 text-left transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:brightness-110",
            accentClassName
          );
          const content = (
            <>
              <Icon className="pointer-events-none absolute -right-3 top-2 h-[92px] w-[92px] opacity-[0.12]" />
              <Icon className="h-6 w-6" />
              <span className="text-sm font-medium">{label}</span>
            </>
          );
          return to !== undefined ? (
            <Link key={label} to={to} className={className}>
              {content}
            </Link>
          ) : (
            <button key={label} type="button" onClick={onClick} className={className}>
              {content}
            </button>
          );
        })}
      </div>
    </section>
  );
}
