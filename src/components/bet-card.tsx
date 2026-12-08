import Link from "next/link";
import { type Bet, isExpired, sideNames, stakeText } from "@/lib/bets";

const STATUS = {
  pending: ["Waiting to be accepted", "bg-warn-soft text-warn"],
  locked: ["Locked", "bg-good-soft text-good"],
  awaiting_result: ["Result proposed", "bg-warn-soft text-warn"],
  disputed: ["Disputed: group vote", "bg-warn-soft text-warn"],
  settled: ["Settled", "bg-sunk text-muted"],
  declined: ["Declined", "bg-sunk text-muted"],
  cancelled: ["Cancelled, no debt", "bg-sunk text-muted"],
  expired: ["Expired", "bg-sunk text-muted"],
} as const;

export function StatusPill({ bet }: { bet: Bet }) {
  const [label, color] = STATUS[isExpired(bet) ? "expired" : bet.status];
  return (
    <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-bold ${color}`}>
      {label}
    </span>
  );
}

export function BetCard({ bet, me, todo }: { bet: Bet; me: string; todo?: string }) {
  return (
    <Link
      href={`/bets/${bet.id}`}
      className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3 outline-accent"
    >
      <StatusPill bet={bet} />
      <p className="font-display text-lg font-bold break-words">{bet.title}</p>
      <p className="text-sm text-muted break-words">
        {sideNames(bet, "A", me)} vs {sideNames(bet, "B", me)}
      </p>
      <p className="font-bold text-accent break-words">{stakeText(bet)}</p>
      {todo && <p className="border-t border-line pt-2 text-sm font-bold">{todo} ›</p>}
    </Link>
  );
}
