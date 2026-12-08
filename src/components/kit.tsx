import type { ReactNode } from "react";

// Small pieces shared by the signed-in screens (no browser code needed).

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">{children}</h2>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
      {children}
    </p>
  );
}

export function Notice({
  children,
  tone = "warn",
}: {
  children: ReactNode;
  tone?: "warn" | "good";
}) {
  return (
    <div
      role="status"
      className={`rounded-2xl px-4 py-3 text-sm ${
        tone === "good" ? "bg-good-soft text-good" : "bg-warn-soft text-warn"
      }`}
    >
      {children}
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent font-display font-bold text-accent-ink"
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

export function DeadbeatBadge() {
  return (
    <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-bold text-warn">
      Deadbeat
    </span>
  );
}

export const Loading = () => <div className="h-40 animate-pulse rounded-2xl bg-surface" />;

export function Footer() {
  return <p className="py-3 text-center text-xs text-muted">Made for MIS325</p>;
}
