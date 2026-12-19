import { forwardRef } from "react";
import { cn } from "@/lib/utils.js";

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, label, id, checked, onChange, ...props }, ref) => (
    <div className="flex items-center gap-3">
      <label className="relative inline-flex cursor-pointer items-center">
        <input
          ref={ref}
          type="checkbox"
          id={id}
          checked={checked}
          onChange={onChange}
          // Transparent but full-size over the track (not sr-only), so pointers and test
          // drivers hit the real input; the track below ignores pointer events.
          className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0"
          {...props}
        />
        <div
          className={cn(
            "pointer-events-none h-5 w-9 rounded-full border border-border bg-bg transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus:ring-2 peer-focus:ring-ring/20",
            "after:absolute after:left-1 after:top-1 after:h-3 after:w-3 after:rounded-full after:bg-fg-subtle after:transition peer-checked:after:translate-x-4 peer-checked:after:bg-surface peer-checked:after:shadow",
            className
          )}
        />
      </label>
      {label && (
        <label htmlFor={id} className="text-sm text-fg-muted cursor-pointer">
          {label}
        </label>
      )}
    </div>
  )
);
Switch.displayName = "Switch";
