import type { InputHTMLAttributes, ReactNode } from "react";

// Small shared building blocks so every form looks the same.

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm font-bold">
      {label}
      <input
        {...input}
        className="rounded-xl border border-line bg-surface px-3 py-2.5 text-base font-normal outline-accent"
      />
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function FormMessage({ state }: { state?: { error?: string; message?: string } }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
        {state.error}
      </p>
    );
  if (state?.message)
    return (
      <p role="status" className="rounded-xl bg-good-soft px-3 py-2 text-sm text-good">
        {state.message}
      </p>
    );
  return null;
}

export function PrimaryButton({ children, pending }: { children: ReactNode; pending?: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-accent px-4 py-3 font-bold text-accent-ink outline-accent disabled:opacity-60"
    >
      {pending ? "Working…" : children}
    </button>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-extrabold tracking-tight ${className}`}>
      Called<span className="text-accent">It</span>
    </span>
  );
}
