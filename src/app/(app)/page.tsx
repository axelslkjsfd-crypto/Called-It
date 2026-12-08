import Link from "next/link";
import { Suspense } from "react";
import { BetCard } from "@/components/bet-card";
import { GroupForms } from "@/components/group-forms";
import { getBetsToAccept } from "@/lib/bets";
import { getMyGroups } from "@/lib/groups";
import { getMe } from "@/lib/profile";
import { supabaseConfigured } from "@/lib/supabase/server";

function SetupNotice() {
  return (
    <div className="rounded-2xl bg-warn-soft px-4 py-3 text-warn" role="status">
      <p className="font-bold">Supabase not set up yet</p>
      <p className="text-sm">
        Add the two values from .env.example to .env.local (or to Vercel&apos;s environment
        variables), then reload.
      </p>
    </div>
  );
}

async function Greeting() {
  const { profile } = await getMe();
  return (
    <>
      <div>
        <p className="text-sm text-muted">Welcome back</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Hey, {profile?.display_name ?? "there"}
        </h1>
      </div>
      {!profile && (
        <div className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">
          Your profile is missing. Run <code>supabase/migrations/0001_profiles.sql</code> in the
          Supabase SQL Editor, then sign up again with a new email.
        </div>
      )}
    </>
  );
}

async function NeedsAction() {
  const { user } = await getMe();
  const bets = await getBetsToAccept(user.id);

  if (!bets?.length)
    return (
      <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
        {bets ? "You're all caught up." : "Couldn't check your bets. Try again in a minute."}
      </p>
    );
  return (
    <>
      {bets.map((bet) => (
        <BetCard key={bet.id} bet={bet} me={user.id} />
      ))}
    </>
  );
}

async function Groups() {
  // Sends signed-out visitors to /login before querying.
  await getMe();
  const groups = await getMyGroups();

  if (!groups)
    return (
      <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">
        Couldn&apos;t load your groups. Try again in a minute.
      </p>
    );
  if (!groups.length)
    return (
      <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
        You&apos;re not in any groups yet. Create one or join with a code.
      </p>
    );

  return (
    <ul className="flex flex-col gap-3">
      {groups.map((g) => (
        <li key={g.id}>
          <Link
            href={`/groups/${g.id}`}
            className="block rounded-2xl border border-line bg-surface px-4 py-3 outline-accent"
          >
            <p className="font-display text-lg font-bold break-words">{g.name}</p>
            <p className="text-sm text-muted">
              {g.members} member{g.members === 1 ? "" : "s"}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  if (!supabaseConfigured) return <SetupNotice />;

  return (
    <>
      <Suspense fallback={<div className="h-16 animate-pulse rounded-2xl bg-surface" />}>
        <Greeting />
      </Suspense>

      <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">
        Needs your action
      </h2>
      <Suspense fallback={<div className="h-20 animate-pulse rounded-2xl bg-surface" />}>
        <NeedsAction />
      </Suspense>

      <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">Your groups</h2>
      <Suspense fallback={<div className="h-20 animate-pulse rounded-2xl bg-surface" />}>
        <Groups />
      </Suspense>
      <GroupForms />
    </>
  );
}
