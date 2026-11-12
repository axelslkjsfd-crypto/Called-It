"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/actions/auth";

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const venmo = String(formData.get("venmo_username") ?? "").trim().replace(/^@/, "");
  if (!displayName) return { error: "Your name can't be empty." };
  if (displayName.length > 40) return { error: "Keep your name under 40 characters." };
  if (venmo && !/^[A-Za-z0-9_-]{5,30}$/.test(venmo))
    return { error: "Venmo usernames are 5–30 letters, numbers, dashes or underscores." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You're signed out. Log in again." };

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, venmo_username: venmo || null })
    .eq("id", user.id);
  if (error) return { error: "Couldn't save your profile. Try again." };

  revalidatePath("/", "layout");
  return { message: "Saved." };
}
