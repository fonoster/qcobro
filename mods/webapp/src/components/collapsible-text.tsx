import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils.js";
import { useI18n } from "../lib/i18n.js";

/**
 * A long mono text (an agent's prompt) cut at eleven whole lines, with "Ver todo" to open it.
 * A text that fits shows no button.
 */
export function CollapsibleText({ children }: { children: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  // Measured while closed: an open box always fits its text.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || open) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children, open]);

  return (
    <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
      <div className="px-5 pb-4 pt-5">
        <div
          ref={box}
          className={cn(
            "overflow-hidden whitespace-pre-wrap break-words font-mono text-xs leading-5 text-fg-muted",
            !open && "max-h-[220px]"
          )}
        >
          {children}
        </div>
      </div>
      {(overflows || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full cursor-pointer items-center gap-1 px-5 py-3 text-[13px] text-fg-muted hover:text-fg"
        >
          {t(open ? "common.showLess" : "common.showAll")}
          <ChevronDown className={cn("h-4 w-4 text-fg-subtle", open && "rotate-180")} />
        </button>
      )}
    </div>
  );
}
