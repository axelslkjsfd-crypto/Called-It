"use client";

import { useActionState } from "react";
import { respondToBet } from "@/app/actions/bets";
import { FormMessage } from "@/components/ui";

export function RespondButtons({ betId }: { betId: string }) {
  const [state, action, pending] = useActionState(respondToBet.bind(null, betId), undefined);

  return (
    <form action={action} className="flex flex-col gap-2">
      <p className="text-sm text-muted">Accepting locks your side of the terms for good.</p>
      <FormMessage state={state} />
      <div className="grid grid-cols-2 gap-2">
        <button
          name="answer"
          value="decline"
          disabled={pending}
          className="rounded-xl border border-line bg-surface px-4 py-3 font-bold outline-accent disabled:opacity-60"
        >
          Decline
        </button>
        <button
          name="answer"
          value="accept"
          disabled={pending}
          className="rounded-xl bg-accent px-4 py-3 font-bold text-accent-ink outline-accent disabled:opacity-60"
        >
          {pending ? "Working…" : "Accept"}
        </button>
      </div>
    </form>
  );
}
