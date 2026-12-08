import { createClient } from "@/lib/supabase/server";

export type GroupSummary = { id: string; name: string; members: number };

export type Group = {
  id: string;
  name: string;
  invite_code: string;
  members: { user_id: string; display_name: string }[];
};

// Row Level Security already limits these to groups the signed-in user is in.
export async function getMyGroups(): Promise<GroupSummary[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .select("id, name, group_members(count)")
    .order("created_at");
  // null means the query failed, e.g. the groups SQL hasn't been run yet.
  if (error) return null;
  return data.map((g) => ({ id: g.id, name: g.name, members: g.group_members[0]?.count ?? 0 }));
}

export async function getGroup(id: string): Promise<Group | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("groups")
    .select("id, name, invite_code, group_members(user_id, joined_at, profiles(display_name))")
    .eq("id", id)
    .order("joined_at", { referencedTable: "group_members" })
    .maybeSingle();
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    invite_code: data.invite_code,
    members: data.group_members.map((m) => {
      // Each member has exactly one profile; the untyped client says "array".
      const profile = m.profiles as unknown as { display_name: string } | null;
      return { user_id: m.user_id, display_name: profile?.display_name ?? "Someone" };
    }),
  };
}
