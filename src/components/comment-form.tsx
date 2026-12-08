"use client";

import { useActionState } from "react";
import { addComment } from "@/app/actions/settle";
import { FormMessage } from "@/components/ui";

export function CommentForm({ betId }: { betId: string }) {
  const [state, action, pending] = useActionState(addComment.bind(null, betId), undefined);

  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          name="body"
          maxLength={500}
          required
          aria-label="Add a comment"
          placeholder="Talk some trash…"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 outline-accent"
        />
        <button
          disabled={pending}
          className="rounded-xl bg-accent px-4 font-bold text-accent-ink outline-accent disabled:opacity-60"
        >
          Post
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
