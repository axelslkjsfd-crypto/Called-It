import { createClient } from "@/lib/supabase/server";

export type Entry = {
  id: string;
  bet_id: string;
  group_id: string;
  debtor_id: string;
  creditor_id: string;
  amount: number | null; // null = favor
  description: string;
  status: "owed" | "marked_paid" | "confirmed";
  created_at: string;
  bet_title: string;
  debtor: { display_name: string; venmo_username: string | null };
  creditor: { display_name: string; venmo_username: string | null };
};

// Row Level Security limits this to groups the signed-in user is in.
export async function getEntries(): Promise<Entry[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ledger_entries")
    .select(
      "id, bet_id, group_id, debtor_id, creditor_id, amount, description, status, created_at, bet:bets(title), debtor:profiles!ledger_entries_debtor_id_fkey(display_name, venmo_username), creditor:profiles!ledger_entries_creditor_id_fkey(display_name, venmo_username)",
    )
    .order("created_at", { ascending: false });
  if (error) return null;

  type Row = Omit<Entry, "bet_title" | "amount"> & {
    amount: number | string | null;
    bet: { title: string } | null;
  };
  return (data as unknown as Row[]).map(({ bet, amount, ...entry }) => ({
    ...entry,
    amount: amount === null ? null : Number(amount),
    bet_title: bet?.title ?? "A bet",
  }));
}
