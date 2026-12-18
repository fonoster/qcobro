import type { ReactNode } from "react";
import { cn } from "@/lib/utils.js";

/**
 * A rounded square (44 px by default) on --secondary holding a 20 px foreground icon (or mono initials).
 * Used by DetailHeader and EmptyState.
 *
 * @example <IconTile><FolderOpenIcon /></IconTile>
 */
export function IconTile({
  children,
  size = 44,
  className
}: {
  children: ReactNode;
  size?: 32 | 36 | 44;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        "flex shrink-0 items-center justify-center bg-elevated font-mono text-sm text-fg",
        size === 44 ? "rounded-[10px]" : "rounded-lg",
        size === 32 ? "[&>svg]:h-[18px] [&>svg]:w-[18px]" : "[&>svg]:h-5 [&>svg]:w-5",
        className
      )}
    >
      {children}
    </span>
  );
}
