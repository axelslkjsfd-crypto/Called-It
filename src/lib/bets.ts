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
  winner_side: "A" | "B" | null;
  participants: Participant[];
  result: Result | null;
};

export type Result = {
  proposed_by: string;
  proposed_winner_side: "A" | "B";
  proof_url: string | null;
  status: "proposed" | "confirmed" | "disputed";
  dispute_votes: { user_id: string; vote_side: "A" | "B" }[];
};

const COLUMNS =
  "id, group_id, created_by, title, terms, stake_type, stake_amount, stake_description, deadline, status, locked_at, winner_side, bet_participants(user_id, side, accepted_at, profiles(display_name)), resolutions(proposed_by, proposed_winner_side, proof_url, status, dispute_votes(user_id, vote_side))";

type Row = Omit<Bet, "participants" | "result"> & {
  bet_participants: unknown;
  resolutions: unknown;
};

function toBet({ bet_participants, resolutions, ...bet }: Row): Bet {
  const rows = bet_participants as (Omit<Participant, "display_name"> & {
    profiles: { display_name: string } | null;
  })[];
  return {
    ...bet,
    // One result per bet, so Supabase may hand back an object or a list.
    result: ((Array.isArray(resolutions) ? resolutions[0] : resolutions) as Result) ?? null,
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

// Every bet in every group I'm in.
export async function getAllBets(): Promise<Bet[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("bets").select(COLUMNS).order("deadline");
  return error ? null : (data as unknown as Row[]).map(toBet);
}

// What, if anything, this person has to do on a bet right now.
export function actionFor(bet: Bet, userId: string): string | null {
  const mine = bet.participants.find((p) => p.user_id === userId);
  const passed = new Date(bet.deadline).getTime() <= Date.now();

  if (bet.status === "pending" && !passed && mine && !mine.accepted_at) return "Accept or decline";
  if (bet.status === "locked" && passed && mine) return "Say who won";
  if (bet.status === "awaiting_result" && mine && bet.result) {
    const proposer = bet.participants.find((p) => p.user_id === bet.result!.proposed_by);
    if (proposer && proposer.side !== mine.side) return "Confirm or dispute the result";
  }
  if (
    bet.status === "disputed" &&
    !mine &&
    !bet.result?.dispute_votes.some((v) => v.user_id === userId)
  )
    return "Vote on a dispute";
  return null;
}

export function deadlinePassed(bet: Bet) {
  return new Date(bet.deadline).getTime() <= Date.now();
}

export function isExpired(bet: Bet) {
  return bet.status === "pending" && deadlinePassed(bet);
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
