"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/actions/auth";

export async function createGroup(_: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Give the group a name." };
  if (name.length > 40) return { error: "Keep the name under 40 characters." };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_group", { group_name: name });
  if (error) return { error: "Couldn't create the group. Try again." };

  revalidatePath("/");
  redirect(`/groups/${id}`);
}

export async function joinGroup(_: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (code.length !== 6) return { error: "Invite codes are 6 characters." };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("join_group", { code });
  if (error)
    return {
      error: error.message.includes("invalid_code")
        ? "No group has that code. Check it and try again."
        : "Couldn't join the group. Try again.",
    };

  revalidatePath("/");
  redirect(`/groups/${id}`);
}
