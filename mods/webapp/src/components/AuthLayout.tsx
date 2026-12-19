import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "./Logo.js";
import { cn } from "@/lib/utils.js";

/**
 * The shared frame of the sign-in pages (sign-in, sign-up, verification, password reset and
 * invitations): one centered card that opens with the Q mark, and an optional `footer` under it
 * (a "¿Ya tienes cuenta?" line, a back link). Behind it, the website's Q drawn as a sound wave.
 */
export function AuthLayout({
  children,
  footer,
  className
}: {
  children: ReactNode;
  /** Content under the card, outside it. */
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-10">
      <div
        aria-hidden
        data-auth-wave
        className="pointer-events-none absolute left-1/2 top-1/2 size-[1287px] -translate-x-1/2 -translate-y-1/2 bg-fg opacity-10"
        style={{
          mask: "url(/voice-wave.svg) center / contain no-repeat",
          WebkitMask: "url(/voice-wave.svg) center / contain no-repeat"
        }}
      />
      <div className="relative flex w-full max-w-[444px] flex-col items-center gap-7">
        <main
          data-auth-card
          className={cn(
            "flex w-full flex-col gap-6 rounded-m border border-border bg-surface p-8",
            className
          )}
        >
          <LogoMark className="mx-auto h-9 w-9" />
          {children}
        </main>
        {footer}
      </div>
    </div>
  );
}

/** The card's centered title and optional subtitle. */
export function AuthHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <h1 className="text-[26px] font-medium leading-tight text-fg">{title}</h1>
      {subtitle && <p className="text-sm text-fg-subtle">{subtitle}</p>}
    </div>
  );
}

/** A centered line under or inside the card: muted text, then a 500-weight link. */
export function AuthFooterLine({ text, to, link }: { text: string; to: string; link: string }) {
  return (
    <p className="text-center text-[13px] text-fg-subtle">
      {text}{" "}
      <Link to={to} className="font-medium text-fg underline-offset-2 hover:underline">
        {link}
      </Link>
    </p>
  );
}

/** The muted "← Volver a iniciar sesión" link under the card, with a lucide arrow. */
export function AuthBackLink({ to = "/login", children }: { to?: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 text-[13px] text-fg-subtle underline-offset-2 hover:text-fg hover:underline"
    >
      <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
      {children}
    </Link>
  );
}
