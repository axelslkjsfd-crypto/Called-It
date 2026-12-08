import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusPill } from "@/components/bet-card";
import { LocalTime } from "@/components/local-time";
import { RespondButtons } from "@/components/respond-buttons";
import { getBet, isExpired, stakeText } from "@/lib/bets";
import { getMe } from "@/lib/profile";

const heading = "mt-2 text-xs font-bold uppercase tracking-widest text-muted";
const card = "rounded-2xl border border-line bg-surface px-4 py-3";

async function BetContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  const bet = await getBet(id);
  if (!bet) notFound();

  const expired = isExpired(bet);
  const mine = bet.participants.find((p) => p.user_id === user.id);
  const canAnswer = bet.status === "pending" && !expired && mine && !mine.accepted_at;

  return (
    <>
      <Link href={`/groups/${bet.group_id}`} className="self-start text-sm font-bold text-muted">
        ‹ Group
      </Link>
      <StatusPill bet={bet} />
      <h1 className="font-display text-3xl font-extrabold tracking-tight break-words">
        {bet.title}
      </h1>

      <div className={card}>
        <p className="whitespace-pre-wrap break-words">{bet.terms}</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
          <dt className="text-muted">Stake</dt>
          <dd className="font-bold break-words">{stakeText(bet)}</dd>
          <dt className="text-muted">Deadline</dt>
          <dd>
            <LocalTime iso={bet.deadline} />
          </dd>
        </dl>
      </div>

      {bet.locked_at ? (
        <p className="rounded-2xl bg-good-soft px-4 py-3 text-sm text-good">
          Terms locked <LocalTime iso={bet.locked_at} />. Nobody can edit them now.
        </p>
      ) : (
        bet.status === "pending" && (
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {expired
              ? "Nobody can accept this any more: the deadline passed first."
              : "Not locked yet. It locks when everyone accepts."}
          </p>
        )
      )}

      {canAnswer && <RespondButtons betId={bet.id} />}

      <h2 className={heading}>Who&apos;s in</h2>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        {bet.participants.map((p) => (
          <li key={p.user_id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0 break-words">
              {p.display_name}
              {p.user_id === user.id && <span className="text-muted"> (you)</span>}
            </span>
            <span className="shrink-0 text-sm text-muted">
              {p.user_id === bet.created_by
                ? "Proposed it"
                : p.accepted_at
                  ? "Accepted"
                  : bet.status === "declined"
                    ? "Did not accept"
                    : "Hasn't answered"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function BetPage({ params }: PageProps<"/bets/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
      <BetContent params={params} />
    </Suspense>
  );
}
