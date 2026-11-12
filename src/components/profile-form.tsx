"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/actions/profile";
import { Field, FormMessage, PrimaryButton } from "@/components/ui";
import type { Profile } from "@/lib/profile";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <Field
        label="Your name"
        name="display_name"
        maxLength={40}
        defaultValue={profile.display_name}
        required
      />
      <Field
        label="Venmo username"
        name="venmo_username"
        maxLength={31}
        defaultValue={profile.venmo_username ?? ""}
        placeholder="your-venmo-username"
        autoComplete="off"
        hint="Optional. Friends who owe you see a Pay with Venmo button only if you add this."
      />
      <FormMessage state={state} />
      <PrimaryButton pending={pending}>Save</PrimaryButton>
    </form>
  );
}
