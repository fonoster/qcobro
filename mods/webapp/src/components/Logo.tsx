import { cn } from "@/lib/utils.js";

/**
 * The Q mark: a ring whose lower right corner is square. Colour follows the theme. Decorative: its
 * link or the page's heading carries the name.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("h-[26px] w-[26px] text-fg", className)}
    >
      <path
        fillRule="evenodd"
        d="M12 2A10 10 0 1 0 12 22H22V12A10 10 0 0 0 12 2ZM12 7A5 5 0 1 1 12 17A5 5 0 0 1 12 7Z"
      />
    </svg>
  );
}
