"use client";

import { useActionState } from "react";
import { createGroup, joinGroup } from "@/app/actions/groups";
import { Field, FormMessage, PrimaryButton } from "@/components/ui";

const card = "rounded-2xl border border-line bg-surface p-4";
const summary = "cursor-pointer font-bold outline-accent";

// Two collapsible cards on the home screen.
export function GroupForms() {
  const [createState, createAction, creating] = useActionState(createGroup, undefined);
  const [joinState, joinAction, joining] = useActionState(joinGroup, undefined);

  return (
    <>
      <details className={card}>
        <summary className={summary}>Join with a code</summary>
        <form action={joinAction} className="mt-3 flex flex-col gap-3">
          <Field
            label="Invite code"
            name="code"
            maxLength={6}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="6 characters"
            required
          />
          <FormMessage state={joinState} />
          <PrimaryButton pending={joining}>Join group</PrimaryButton>
        </form>
      </details>

      <details className={card}>
        <summary className={summary}>New group</summary>
        <form action={createAction} className="mt-3 flex flex-col gap-3">
          <Field
            label="Group name"
            name="name"
            maxLength={40}
            placeholder="e.g. Yugo 4th Floor"
            required
          />
          <FormMessage state={createState} />
          <PrimaryButton pending={creating}>Create group</PrimaryButton>
        </form>
      </details>
    </>
  );
}
