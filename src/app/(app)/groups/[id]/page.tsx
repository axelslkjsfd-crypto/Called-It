import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BetCard } from "@/components/bet-card";
import { CopyCode } from "@/components/copy-code";
import { getGroupBets, isOpen } from "@/lib/bets";
import { getGroup } from "@/lib/groups";
import { getMe } from "@/lib/profile";

async function GroupContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  const group = await getGroup(id);
  // Also covers groups you aren't in: the database won't return them.
  if (!group) notFound();

  const bets = await getGroupBets(group.id);
  const open = bets?.filter(isOpen) ?? [];
  const past = bets?.filter((bet) => !isOpen(bet)) ?? [];

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight break-words">
        {group.name}
      </h1>

      <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
        <div>
          <p className="text-sm text-muted">Invite code</p>
          <p className="font-display text-2xl font-extrabold tracking-[0.18em] select-all">
            {group.invite_code}
          </p>
        </div>
        <CopyCode code={group.invite_code} />
      </div>

      <Link
        href={`/groups/${group.id}/new-bet`}
        className="rounded-xl bg-accent px-4 py-3 text-center font-bold text-accent-ink outline-accent"
      >
        New bet
      </Link>

      <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">Open bets</h2>
      {!bets ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">
          Couldn&apos;t load the bets. Try again in a minute.
        </p>
      ) : open.length ? (
        open.map((bet) => <BetCard key={bet.id} bet={bet} me={user.id} />)
      ) : (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
          No open bets.
        </p>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">Past bets</h2>
          {past.map((bet) => (
            <BetCard key={bet.id} bet={bet} me={user.id} />
          ))}
        </>
      )}

      <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">
        Members ({group.members.length})
      </h2>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        {group.members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 py-3">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-accent font-display font-bold text-accent-ink"
            >
              {m.display_name[0]?.toUpperCase()}
            </span>
            <span className="min-w-0 break-words">
              {m.display_name}
              {m.user_id === user.id && <span className="text-muted"> (you)</span>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function GroupPage({ params }: PageProps<"/groups/[id]">) {
  return (
    <>
      <Link href="/" className="self-start text-sm font-bold text-muted">
        ‹ Home
      </Link>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
        <GroupContent params={params} />
      </Suspense>
    </>
  );
}
