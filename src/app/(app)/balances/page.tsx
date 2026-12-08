import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { clearEven, confirmReceived, favorConfirm, favorDone, markPaid } from "@/app/actions/settle";
import { ActionForm } from "@/components/action-form";
import { Avatar, Empty, Heading, Loading, Notice } from "@/components/kit";
import { type Entry, getEntries } from "@/lib/ledger";
import { getMe } from "@/lib/profile";
import { type Balance, balances, money } from "@/lib/stats";

export const metadata: Metadata = { title: "Balances · Called It" };

const card = "flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4";

function venmoLink(username: string, amount: number, note: string) {
  return `https://venmo.com/${encodeURIComponent(username)}?txn=pay&amount=${amount.toFixed(2)}&note=${encodeURIComponent(note)}`;
}

function Favor({ entry, me }: { entry: Entry; me: string }) {
  const iOwe = entry.debtor_id === me;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <p className="break-words">
        <span className="font-bold">{entry.description}</span>
        <span className="block text-sm text-muted">
          {iOwe ? "You owe this" : "They owe you this"} ·{" "}
          <Link href={`/bets/${entry.bet_id}`} className="underline">
            {entry.bet_title}
          </Link>
        </span>
      </p>
      {entry.status === "owed" && iOwe && (
        <ActionForm
          action={favorDone.bind(null, entry.id)}
          buttons={[{ value: "done", label: "Done", primary: true }]}
        />
      )}
      {entry.status === "marked_paid" &&
        (iOwe ? (
          <p className="text-sm text-muted">Waiting for them to confirm.</p>
        ) : (
          <ActionForm
            action={favorConfirm.bind(null, entry.id)}
            hint="They say it's done."
            buttons={[{ value: "confirm", label: "Confirm done", primary: true }]}
          />
        ))}
    </div>
  );
}

function Person({ balance: b, me }: { balance: Balance; me: string }) {
  const even = b.net === 0 && (b.hasUnpaid || b.hasPending);
  return (
    <li className={card}>
      <div className="flex items-center gap-3">
        <Avatar name={b.name} />
        <span className="min-w-0 flex-1 font-bold break-words">{b.name}</span>
        {(b.hasUnpaid || b.hasPending) && (
          <span
            className={`text-right font-display text-xl font-extrabold ${
              b.net > 0 ? "text-good" : b.net < 0 ? "text-accent" : "text-muted"
            }`}
          >
            {money(Math.abs(b.net))}
            <span className="block font-sans text-xs font-normal text-muted">
              {b.net > 0 ? "owes you" : b.net < 0 ? "you owe" : "even"}
            </span>
          </span>
        )}
      </div>

      {even ? (
        <ActionForm
          action={clearEven.bind(null, b.otherId)}
          hint="Your debts cancel out. Nobody needs to pay."
          buttons={[{ value: "clear", label: "Clear it", primary: true }]}
        />
      ) : (
        <>
          {b.unpaid < 0 && (
            <>
              {b.venmo ? (
                <a
                  href={venmoLink(b.venmo, -b.unpaid, "Called It: settling our bets")}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-[#008cff] px-4 py-3 text-center font-bold text-white outline-accent"
                >
                  Pay {money(-b.unpaid)} with Venmo
                </a>
              ) : (
                <p className="text-sm text-muted">
                  {b.name} hasn&apos;t added a Venmo username. Pay them another way.
                </p>
              )}
              <ActionForm
                action={markPaid.bind(null, b.otherId, -b.unpaid)}
                buttons={[{ value: "paid", label: `I paid ${money(-b.unpaid)}` }]}
              />
            </>
          )}
          {b.pending > 0 && (
            <ActionForm
              action={confirmReceived.bind(null, b.otherId, b.pending)}
              hint={`${b.name} says they paid you ${money(b.pending)}.`}
              buttons={[{ value: "confirm", label: "Confirm received", primary: true }]}
            />
          )}
          {b.pending < 0 && (
            <p className="text-sm text-muted">
              You marked {money(-b.pending)} paid. Waiting for {b.name} to confirm.
            </p>
          )}
        </>
      )}

      {b.favors.map((entry) => (
        <Favor key={entry.id} entry={entry} me={me} />
      ))}
    </li>
  );
}

async function Content() {
  const { user } = await getMe();
  const entries = await getEntries();
  if (!entries) return <Notice>Couldn&apos;t load your balances. Try again in a minute.</Notice>;

  const open = balances(entries, user.id);
  const history = entries.filter(
    (e) => e.status === "confirmed" && (e.debtor_id === user.id || e.creditor_id === user.id),
  );

  return (
    <>
      {open.length ? (
        <ul className="flex flex-col gap-3">
          {open.map((b) => (
            <Person key={b.otherId} balance={b} me={user.id} />
          ))}
        </ul>
      ) : (
        <Empty>You&apos;re square with everyone.</Empty>
      )}

      {history.length > 0 && (
        <>
          <Heading>Paid up</Heading>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
            {history.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 break-words">
                  {e.debtor_id === user.id ? "You" : e.debtor.display_name} →{" "}
                  {e.creditor_id === user.id ? "you" : e.creditor.display_name}
                  <span className="block text-muted">{e.bet_title}</span>
                </span>
                <span className="font-bold break-words">
                  {e.amount === null ? e.description : money(e.amount)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-muted">
        Called It never holds or moves money. It only keeps track.
      </p>
    </>
  );
}

export default function BalancesPage() {
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Balances</h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}
