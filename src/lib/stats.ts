// The app's calculations, with no database code in them.
import type { Bet } from "@/lib/bets";
import type { Entry } from "@/lib/ledger";

const DAY = 24 * 60 * 60 * 1000;
export const REMINDER_DAYS = 3;
export const DEADBEAT_DAYS = 7;

export const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

// Add in whole cents so 0.1 + 0.2 doesn't turn into 0.30000000000000004.
const total = (amounts: number[]) =>
  amounts.reduce((sum, a) => sum + Math.round(a * 100), 0) / 100;

export type Balance = {
  otherId: string;
  name: string;
  venmo: string | null;
  net: number; // everything not yet confirmed. Positive: they owe me.
  unpaid: number; // the part nobody has marked paid yet
  pending: number; // the part marked paid, waiting to be confirmed
  hasUnpaid: boolean;
  hasPending: boolean;
  favors: Entry[];
};

// One line per person I have something open with.
export function balances(entries: Entry[], me: string): Balance[] {
  const people = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.status === "confirmed" || (e.debtor_id !== me && e.creditor_id !== me)) continue;
    const other = e.debtor_id === me ? e.creditor_id : e.debtor_id;
    people.set(other, [...(people.get(other) ?? []), e]);
  }

  return [...people].map(([otherId, list]) => {
    const person = list[0].debtor_id === me ? list[0].creditor : list[0].debtor;
    const cash = list.filter((e) => e.amount !== null);
    const sum = (rows: Entry[]) =>
      total(rows.map((e) => (e.creditor_id === me ? e.amount! : -e.amount!)));
    const unpaid = cash.filter((e) => e.status === "owed");
    const pending = cash.filter((e) => e.status === "marked_paid");
    return {
      otherId,
      name: person.display_name,
      venmo: person.venmo_username,
      net: sum(cash),
      unpaid: sum(unpaid),
      pending: sum(pending),
      hasUnpaid: unpaid.length > 0,
      hasPending: pending.length > 0,
      favors: list.filter((e) => e.amount === null),
    };
  });
}

// Debts this person still hasn't paid after `days`. A money debt only counts if
// they come out behind with that friend once debts both ways are netted.
export function overdue(entries: Entry[], userId: string, days: number): Entry[] {
  const behind = new Set(
    balances(entries, userId)
      .filter((b) => b.unpaid < 0)
      .map((b) => b.otherId),
  );
  return entries.filter(
    (e) =>
      e.debtor_id === userId &&
      e.status === "owed" &&
      Date.now() - new Date(e.created_at).getTime() > days * DAY &&
      (e.amount === null || behind.has(e.creditor_id)),
  );
}

// Paid and confirmed debts ÷ all debts. "—" if they've never owed anything.
export function paybackRate(entries: Entry[], userId: string): string {
  const owed = entries.filter((e) => e.debtor_id === userId);
  if (!owed.length) return "—";
  return `${Math.round((owed.filter((e) => e.status === "confirmed").length / owed.length) * 100)}%`;
}

export function record(bets: Bet[], userId: string) {
  let wins = 0;
  let losses = 0;
  for (const bet of bets) {
    const side = bet.participants.find((p) => p.user_id === userId)?.side;
    if (bet.status !== "settled" || !side) continue;
    if (side === bet.winner_side) wins++;
    else losses++;
  }
  return { wins, losses };
}
