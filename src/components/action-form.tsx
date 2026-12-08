"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/ui";
import type { FormState } from "@/app/actions/auth";

type Button = { value: string; label: string; primary?: boolean };

// One or two buttons that run a server action and show its error, if any.
export function ActionForm({
  action,
  buttons,
  hint,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  buttons: Button[];
  hint?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);

  return (
    <form action={run} className="flex flex-col gap-2">
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <FormMessage state={state} />
      <div className={`grid gap-2 ${buttons.length > 1 ? "grid-cols-2" : ""}`}>
        {buttons.map((button) => (
          <button
            key={button.value}
            name="answer"
            value={button.value}
            disabled={pending}
            className={`rounded-xl px-4 py-3 font-bold break-words outline-accent disabled:opacity-60 ${
              button.primary ? "bg-accent text-accent-ink" : "border border-line bg-surface"
            }`}
          >
            {pending ? "Working…" : button.label}
          </button>
        ))}
      </div>
    </form>
  );
}
