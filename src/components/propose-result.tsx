"use client";

import { type FormEvent, useState, useTransition } from "react";
import { proposeResult } from "@/app/actions/settle";
import { FormMessage, PrimaryButton } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function ProposeResult({
  betId,
  sides,
}: {
  betId: string;
  sides: { side: "A" | "B"; names: string }[];
}) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const side = data.get("side") as "A" | "B" | null;
    const file = data.get("proof") as File;
    if (!side) return setError("Pick who won.");
    if (file.size > MAX_BYTES) return setError("That photo is over 5 MB. Pick a smaller one.");
    if (file.size && !TYPES.includes(file.type))
      return setError("Use a JPG, PNG, WEBP or GIF image.");

    setError(undefined);
    startTransition(async () => {
      // The photo goes straight to Supabase Storage; only its path is saved.
      let path: string | null = null;
      if (file.size) {
        path = `${betId}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
        const upload = await createClient().storage.from("proofs").upload(path, file);
        if (upload.error) return setError(`Couldn't upload the photo. (${upload.error.message})`);
      }
      const result = await proposeResult(betId, side, path);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-bold">Who won?</legend>
        {sides.map((s) => (
          <label
            key={s.side}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 has-checked:border-accent"
          >
            <input type="radio" name="side" value={s.side} className="accent-accent" />
            <span className="min-w-0 break-words">{s.names}</span>
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-sm font-bold">
        Proof photo (optional)
        <input
          type="file"
          name="proof"
          accept={TYPES.join(",")}
          className="text-sm font-normal text-muted file:mr-3 file:rounded-lg file:border file:border-line file:bg-sunk file:px-3 file:py-2 file:text-foreground"
        />
        <span className="text-xs font-normal text-muted">Images only, up to 5 MB.</span>
      </label>
      <FormMessage state={{ error }} />
      <PrimaryButton pending={pending}>Propose result</PrimaryButton>
    </form>
  );
}
