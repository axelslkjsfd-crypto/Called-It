import { createClient } from "@/lib/supabase/server";

export type BetStatus =
  | "pending"
  | "locked"
  | "awaiting_result"
  | "disputed"
  | "settled"
  | "declined"
  | "cancelled";

export type Participant = {
  user_id: string;
  side: "A" | "B";
  accepted_at: string | null;
  display_name: string;
};

export type Bet = {
  id: string;
  group_id: string;
  created_by: string;
  title: string;
  terms: string;
  stake_type: "money" | "favor";
  stake_amount: number | null;
  stake_description: string | null;
  deadline: string;
  status: BetStatus;
  locked_at: string | null;
  participants: Participant[];
};

const COLUMNS =
  "id, group_id, created_by, title, terms, stake_type, stake_amount, stake_description, deadline, status, locked_at, bet_participants(user_id, side, accepted_at, profiles(display_name))";

type Row = Omit<Bet, "participants"> & { bet_participants: unknown };

function toBet({ bet_participants, ...bet }: Row): Bet {
  const rows = bet_participants as (Omit<Participant, "display_name"> & {
    profiles: { display_name: string } | null;
  })[];
  return {
    ...bet,
    participants: rows
      .map(({ profiles, ...p }) => ({ ...p, display_name: profiles?.display_name ?? "Someone" }))
      .sort((a, b) => a.side.localeCompare(b.side) || a.display_name.localeCompare(b.display_name)),
  };
}

// Row Level Security limits all of these to groups the signed-in user is in.
// null from a list means the query failed, e.g. the bets SQL hasn't been run.
export async function getGroupBets(groupId: string): Promise<Bet[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bets")
    .select(COLUMNS)
    .eq("group_id", groupId)
    .order("created_at", { ascending: false });
  return error ? null : (data as unknown as Row[]).map(toBet);
}

export async function getBet(id: string): Promise<Bet | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("bets").select(COLUMNS).eq("id", id).maybeSingle();
  return data ? toBet(data as unknown as Row) : null;
}

export async function getBetsToAccept(userId: string): Promise<Bet[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bets")
    .select(COLUMNS)
    .eq("status", "pending")
    .gt("deadline", new Date().toISOString())
    .order("deadline");
  if (error) return null;
  return (data as unknown as Row[])
    .map(toBet)
    .filter((b) => b.participants.some((p) => p.user_id === userId && !p.accepted_at));
}

export function isExpired(bet: Bet) {
  return bet.status === "pending" && new Date(bet.deadline).getTime() <= Date.now();
}

export function isOpen(bet: Bet) {
  return !["settled", "declined", "cancelled"].includes(bet.status) && !isExpired(bet);
}

export function stakeText(bet: Bet) {
  return bet.stake_type === "money"
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
        Number(bet.stake_amount),
      )
    : (bet.stake_description ?? "A favor");
}

export function sideNames(bet: Bet, side: "A" | "B", me: string) {
  return bet.participants
    .filter((p) => p.side === side)
    .map((p) => (p.user_id === me ? "You" : p.display_name))
    .join(", ");
}
