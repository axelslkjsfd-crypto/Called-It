import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  display_name: string;
  venmo_username: string | null;
  avatar_url: string | null;
};

// The signed-in user and their profile row. cache() means several components
// on one page share a single lookup.
export const getMe = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, venmo_username, avatar_url")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  // profile is null if the profiles SQL hasn't been run yet.
  return { user, profile };
});
