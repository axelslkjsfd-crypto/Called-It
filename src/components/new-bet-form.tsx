"use client";

import { type FormEvent, startTransition, useActionState, useState } from "react";
import { createBet } from "@/app/actions/bets";
import { Field, FormMessage, PrimaryButton } from "@/components/ui";

const choice =
  "flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 has-checked:border-accent";

export function NewBetForm({
  groupId,
  opponents,
}: {
  groupId: string;
  opponents: { user_id: string; display_name: string }[];
}) {
  const [state, action, pending] = useActionState(createBet.bind(null, groupId), undefined);
  const [stakeType, setStakeType] = useState<"money" | "favor">("money");

  // Submitting by hand (not <form action>) keeps what you typed if there's an
  // error, and lets us convert the deadline using this device's time zone.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const deadline = new Date(String(data.get("deadline")));
    data.set("deadline", Number.isNaN(deadline.getTime()) ? "" : deadline.toISOString());
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Title" name="title" maxLength={80} placeholder="e.g. Apple Cup" required />
      <label className="flex flex-col gap-1 text-sm font-bold">
        Terms
        <textarea
          name="terms"
          rows={3}
          maxLength={500}
          required
          placeholder="e.g. I say the Cougs win the Apple Cup. You say they lose."
          className="rounded-xl border border-line bg-surface px-3 py-2.5 text-base font-normal outline-accent"
        />
        <span className="text-xs font-normal text-muted">
          Say which side you&apos;re on. This can&apos;t be changed once it&apos;s accepted.
        </span>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-bold">Who are you betting against?</legend>
        {opponents.map((o) => (
          <label key={o.user_id} className={choice}>
            <input
              type="checkbox"
              name="opponents"
              value={o.user_id}
              defaultChecked={opponents.length === 1}
              className="accent-accent"
            />
            <span className="min-w-0 break-words">{o.display_name}</span>
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-bold">Stake</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["money", "favor"] as const).map((type) => (
            <label key={type} className={choice}>
              <input
                type="radio"
                name="stake_type"
                value={type}
                checked={stakeType === type}
                onChange={() => setStakeType(type)}
                className="accent-accent"
              />
              {type === "money" ? "Money" : "Favor"}
            </label>
          ))}
        </div>
      </fieldset>
      {stakeType === "money" ? (
        <Field
          key="amount"
          label="Amount ($)"
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          max="10000"
          step="0.01"
          hint="Between you and each person you pick."
          required
        />
      ) : (
        <Field
          key="favor"
          label="What does the loser owe?"
          name="favor"
          maxLength={120}
          placeholder="e.g. Loser buys Cougar Country"
          required
        />
      )}

      <Field label="Deadline" name="deadline" type="datetime-local" required />
      <FormMessage state={state} />
      <PrimaryButton pending={pending}>Send bet</PrimaryButton>
    </form>
  );
}
