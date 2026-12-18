import { Link } from "react-router-dom";
import { cn } from "@/lib/utils.js";
import type { Icon } from "./icons.js";

export interface QuickLink {
  to: string;
  label: string;
  icon: Icon;
  /** The tile's accent pair, e.g. "bg-accent-violet text-accent-violet-fg". */
  accentClassName: string;
}

/** The Panel's quick links: colored tiles with their icon repeated large and faint behind. */
export function QuickLinks({ links }: { links: QuickLink[] }) {
  return (
    <div className="grid grid-cols-4 gap-4">
      {links.map(({ to, label, icon: Icon, accentClassName }) => (
        <Link
          key={to}
          to={to}
          className={cn(
            "relative flex h-[92px] flex-col justify-between overflow-hidden rounded-card p-4 transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:brightness-110",
            accentClassName
          )}
        >
          <Icon className="pointer-events-none absolute -right-3 top-2 h-[92px] w-[92px] opacity-[0.12]" />
          <Icon className="h-6 w-6" />
          <span className="text-sm font-medium">{label}</span>
        </Link>
      ))}
    </div>
  );
}
