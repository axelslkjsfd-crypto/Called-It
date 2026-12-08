import Link from "next/link";
import { Suspense } from "react";
import { BetCard } from "@/components/bet-card";
import { GroupForms } from "@/components/group-forms";
import { Empty, Heading, Loading, Notice } from "@/components/kit";
import { actionFor, getAllBets } from "@/lib/bets";
import { getMyGroups } from "@/lib/groups";
import { getEntries } from "@/lib/ledger";
import { getMe } from "@/lib/profile";
import { balances, money, overdue, REMINDER_DAYS } from "@/lib/stats";
import { supabaseConfigured } from "@/lib/supabase/server";

function SetupNotice() {
  return (
    <Notice>
      <p className="font-bold">Supabase not set up yet</p>
      <p>
        Add the two values from .env.example to .env.local (or to Vercel&apos;s environment
        variables), then reload.
      </p>
    </Notice>
  );
}

async function Greeting() {
  const { profile } = await getMe();
  return (
    <div>
      <p className="text-sm text-muted">Welcome back</p>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        Hey, {profile?.display_name ?? "there"}
      </h1>
    </div>
  );
}

function ToDo({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <Link
      href={href}
      className="block rounded-2xl border border-line bg-surface px-4 py-3 outline-accent"
    >
      <p className="font-bold break-words">{title}</p>
      <p className="text-sm text-muted break-words">{detail} ›</p>
    </Link>
  );
}

async function NeedsAction() {
  const { user } = await getMe();
  const [bets, entries] = await Promise.all([getAllBets(), getEntries()]);
  if (!bets || !entries) return <Empty>Couldn&apos;t check your bets. Try again in a minute.</Empty>;

  const betTodos = bets.flatMap((bet) => {
    const todo = actionFor(bet, user.id);
    return todo ? [<BetCard key={bet.id} bet={bet} me={user.id} todo={todo} />] : [];
  });

  // Debts to pay and payments to confirm.
  const debts = balances(entries, user.id).flatMap((b) => {
    const list = [];
    if (b.unpaid < 0)
      list.push(
        <ToDo
          key={`pay-${b.otherId}`}
          href="/balances"
          title={`You owe ${b.name} ${money(-b.unpaid)}`}
          detail="Settle up"
        />,
      );
    if (b.pending > 0)
      list.push(
        <ToDo
          key={`confirm-${b.otherId}`}
          href="/balances"
          title={`${b.name} says they paid you ${money(b.pending)}`}
          detail="Confirm it"
        />,
      );
    for (const f of b.favors) {
      const iOwe = f.debtor_id === user.id;
      if (iOwe ? f.status !== "owed" : f.status !== "marked_paid") continue;
      list.push(
        <ToDo
          key={f.id}
          href="/balances"
          title={iOwe ? `You owe ${b.name}: ${f.description}` : `${b.name} says it's done: ${f.description}`}
          detail={iOwe ? "Mark it done" : "Confirm it"}
        />,
      );
    }
    return list;
  });

  const late = overdue(entries, user.id, REMINDER_DAYS);

  return (
    <>
      {late.length > 0 && (
        <Notice>
          <p className="font-bold">
            Reminder: {late.length} debt{late.length === 1 ? " is" : "s are"} more than{" "}
            {REMINDER_DAYS} days old
          </p>
          <Link href="/balances" className="font-bold underline">
            Pay up
          </Link>
        </Notice>
      )}
      {betTodos}
      {debts}
      {!betTodos.length && !debts.length && <Empty>You&apos;re all caught up.</Empty>}
    </>
  );
}

async function Groups() {
  // Sends signed-out visitors to /login before querying.
  await getMe();
  const groups = await getMyGroups();

  if (!groups) return <Notice>Couldn&apos;t load your groups. Try again in a minute.</Notice>;
  if (!groups.length)
    return <Empty>You&apos;re not in any groups yet. Create one or join with a code.</Empty>;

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

      <Heading>Needs your action</Heading>
      <Suspense fallback={<Loading />}>
        <NeedsAction />
      </Suspense>

      <Heading>Your groups</Heading>
      <Suspense fallback={<Loading />}>
        <Groups />
      </Suspense>
      <GroupForms />
    </>
  );
}
