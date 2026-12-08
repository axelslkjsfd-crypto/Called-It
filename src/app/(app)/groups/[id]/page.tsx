import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BetCard } from "@/components/bet-card";
import { CopyCode } from "@/components/copy-code";
import { Avatar, DeadbeatBadge, Empty, Heading, Loading, Notice } from "@/components/kit";
import { type Bet, getGroupBets, isOpen } from "@/lib/bets";
import { type Group, getGroup } from "@/lib/groups";
import { type Entry, getEntries } from "@/lib/ledger";
import { getMe } from "@/lib/profile";
import { DEADBEAT_DAYS, money, overdue, paybackRate, record } from "@/lib/stats";

const TABS = [
  ["bets", "Bets"],
  ["leaderboard", "Leaderboard"],
  ["balances", "Balances"],
] as const;

function BetsTab({ group, bets, me }: { group: Group; bets: Bet[]; me: string }) {
  const open = bets.filter(isOpen);
  const past = bets.filter((bet) => !isOpen(bet));
  return (
    <>
      <Link
        href={`/groups/${group.id}/new-bet`}
        className="rounded-xl bg-accent px-4 py-3 text-center font-bold text-accent-ink outline-accent"
      >
        New bet
      </Link>

      <Heading>Open bets</Heading>
      {open.length ? (
        open.map((bet) => <BetCard key={bet.id} bet={bet} me={me} />)
      ) : (
        <Empty>No open bets. Start one.</Empty>
      )}

      {past.length > 0 && (
        <>
          <Heading>Past bets</Heading>
          {past.map((bet) => (
            <BetCard key={bet.id} bet={bet} me={me} />
          ))}
        </>
      )}

      <Heading>Members ({group.members.length})</Heading>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        {group.members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 py-3">
            <Avatar name={m.display_name} />
            <span className="min-w-0 break-words">
              {m.display_name}
              {m.user_id === me && <span className="text-muted"> (you)</span>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

// Ranked by wins minus losses, then wins.
function LeaderboardTab({
  group,
  bets,
  entries,
  me,
}: {
  group: Group;
  bets: Bet[];
  entries: Entry[];
  me: string;
}) {
  const rows = group.members
    .map((m) => ({ ...m, ...record(bets, m.user_id) }))
    .sort((a, b) => b.wins - b.losses - (a.wins - a.losses) || b.wins - a.wins);

  return (
    <>
      <ol className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        {rows.map((row, i) => (
          <li key={row.user_id} className="flex items-center gap-3 py-3">
            <span className="w-5 shrink-0 text-center font-display font-bold text-muted">
              {i + 1}
            </span>
            <Avatar name={row.display_name} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 break-words">
                {row.display_name}
                {row.user_id === me && <span className="text-muted">(you)</span>}
                {overdue(entries, row.user_id, DEADBEAT_DAYS).length > 0 && <DeadbeatBadge />}
              </span>
              <span className="block text-xs text-muted">
                Payback rate: {paybackRate(entries, row.user_id)}
              </span>
            </span>
            <span className="shrink-0 font-display text-lg font-extrabold">
              {row.wins}–{row.losses}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted">
        Record is wins–losses on settled bets in this group. Payback rate is debts paid and
        confirmed out of all debts. A debt unpaid for {DEADBEAT_DAYS} days earns the Deadbeat badge.
      </p>
    </>
  );
}

// Who owes who inside this group, netted per pair.
function BalancesTab({ entries, me }: { entries: Entry[]; me: string }) {
  const pairs = new Map<string, { a: Entry["debtor_id"]; names: Record<string, string>; cents: number }>();
  const favors = entries.filter((e) => e.amount === null && e.status !== "confirmed");
  for (const e of entries) {
    if (e.amount === null || e.status === "confirmed") continue;
    const [a, b] = [e.debtor_id, e.creditor_id].sort();
    const pair = pairs.get(`${a}:${b}`) ?? { a, names: {}, cents: 0 };
    pair.names[e.debtor_id] = e.debtor_id === me ? "You" : e.debtor.display_name;
    pair.names[e.creditor_id] = e.creditor_id === me ? "you" : e.creditor.display_name;
    // Positive: the first person of the pair owes the second.
    pair.cents += Math.round(e.amount * 100) * (e.debtor_id === a ? 1 : -1);
    pairs.set(`${a}:${b}`, pair);
  }
  const lines = [...pairs]
    .filter(([, p]) => p.cents !== 0)
    .map(([key, p]) => {
      const [a, b] = key.split(":");
      const [from, to] = p.cents > 0 ? [a, b] : [b, a];
      const name = p.names[from] === "you" ? "You" : p.names[from];
      return {
        key,
        text: `${name} ${name === "You" ? "owe" : "owes"} ${p.names[to] === "You" ? "you" : p.names[to]}`,
        value: money(Math.abs(p.cents) / 100),
      };
    })
    .concat(
      favors.map((e) => ({
        key: e.id,
        text: `${e.debtor_id === me ? "You owe" : `${e.debtor.display_name} owes`} ${
          e.creditor_id === me ? "you" : e.creditor.display_name
        }`,
        value: e.description,
      })),
    );

  return (
    <>
      {lines.length ? (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
          {lines.map((line) => (
            <li key={line.key} className="flex justify-between gap-3 py-3">
              <span className="min-w-0 break-words">{line.text}</span>
              <span className="text-right font-bold break-words">{line.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Nobody owes anybody in this group.</Empty>
      )}
      <Link href="/balances" className="text-center text-sm font-bold underline">
        Pay or confirm on your Balances screen
      </Link>
    </>
  );
}

async function GroupContent({ params, searchParams }: PageProps<"/groups/[id]">) {
  const { id } = await params;
  const { tab = "bets" } = await searchParams;
  const { user } = await getMe();
  const group = await getGroup(id);
  // Also covers groups you aren't in: the database won't return them.
  if (!group) notFound();

  const bets = await getGroupBets(group.id);
  const entries = (await getEntries())?.filter((e) => e.group_id === group.id);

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

      <nav aria-label="Group sections" className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "bets" ? `/groups/${group.id}` : `/groups/${group.id}?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={`rounded-lg py-2 text-center text-sm font-bold ${
              tab === key ? "bg-accent text-accent-ink" : "text-muted"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {!bets || !entries ? (
        <Notice>Couldn&apos;t load this group&apos;s bets. Try again in a minute.</Notice>
      ) : tab === "leaderboard" ? (
        <LeaderboardTab group={group} bets={bets} entries={entries} me={user.id} />
      ) : tab === "balances" ? (
        <BalancesTab entries={entries} me={user.id} />
      ) : (
        <BetsTab group={group} bets={bets} me={user.id} />
      )}
    </>
  );
}

export default function GroupPage(props: PageProps<"/groups/[id]">) {
  return (
    <>
      <Link href="/" className="self-start text-sm font-bold text-muted">
        ‹ Home
      </Link>
      <Suspense fallback={<Loading />}>
        <GroupContent {...props} />
      </Suspense>
    </>
  );
}
