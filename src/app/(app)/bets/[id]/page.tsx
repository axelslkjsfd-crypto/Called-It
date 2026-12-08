import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { answerResult, castVote, deleteComment } from "@/app/actions/settle";
import { respondToBet } from "@/app/actions/bets";
import { ActionForm } from "@/components/action-form";
import { StatusPill } from "@/components/bet-card";
import { CommentForm } from "@/components/comment-form";
import { DeadbeatBadge, Empty, Heading, Loading, Notice } from "@/components/kit";
import { LocalTime } from "@/components/local-time";
import { ProposeResult } from "@/components/propose-result";
import { type Bet, deadlinePassed, getBet, isExpired, sideNames, stakeText } from "@/lib/bets";
import { getEntries } from "@/lib/ledger";
import { getMe } from "@/lib/profile";
import { DEADBEAT_DAYS, overdue, paybackRate } from "@/lib/stats";
import { createClient } from "@/lib/supabase/server";

const card = "rounded-2xl border border-line bg-surface px-4 py-3";

// Proof photos are private, so make a link that works for one hour.
async function Proof({ path }: { path: string }) {
  const supabase = await createClient();
  const { data } = await supabase.storage.from("proofs").createSignedUrl(path, 3600);
  if (!data) return null;
  return (
    <a href={data.signedUrl} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={data.signedUrl}
        alt="Proof photo"
        className="max-h-72 w-full rounded-2xl border border-line object-cover"
      />
    </a>
  );
}

// Everything about who won, depending on where the bet is.
function ResultSection({ bet, me }: { bet: Bet; me: string }) {
  const mine = bet.participants.find((p) => p.user_id === me);
  const passed = deadlinePassed(bet);
  const { result } = bet;

  if (bet.status === "locked") {
    if (!passed)
      return (
        <p className="text-sm text-muted">
          After the deadline, either side can say who won.
        </p>
      );
    if (!mine) return <Notice>Waiting for someone in the bet to say who won.</Notice>;
    return (
      <ProposeResult
        betId={bet.id}
        sides={(["A", "B"] as const).map((side) => ({ side, names: sideNames(bet, side, me) }))}
      />
    );
  }

  if (!result) return null;
  const proposer = bet.participants.find((p) => p.user_id === result.proposed_by);
  const claim = (
    <p className="text-sm">
      <strong>{proposer?.user_id === me ? "You" : proposer?.display_name}</strong> said the winner
      is <strong>{sideNames(bet, result.proposed_winner_side, me).replace(/^You\b/, "you")}</strong>.
    </p>
  );
  const votes = (side: "A" | "B") => result.dispute_votes.filter((v) => v.vote_side === side).length;
  const myVote = result.dispute_votes.find((v) => v.user_id === me);

  return (
    <>
      <Heading>Result</Heading>
      {bet.status === "settled" && bet.winner_side && (
        <Notice tone="good">
          <p className="font-display text-lg font-bold">
            Winner: {sideNames(bet, bet.winner_side, me)}
          </p>
          <p>
            {result.status === "disputed" ? "Decided by group vote." : "Both sides agreed."}{" "}
            <Link href="/balances" className="font-bold underline">
              See balances
            </Link>
          </p>
        </Notice>
      )}
      {bet.status === "cancelled" && (
        <Notice>
          This bet was disputed and the group couldn&apos;t decide it, so nobody owes anything.
        </Notice>
      )}
      <div className={`${card} flex flex-col gap-2`}>
        {claim}
        {result.status === "disputed" && <p className="text-sm">The other side disputed it.</p>}
        {(result.dispute_votes.length > 0 || bet.status === "disputed") && (
          <p className="text-sm text-muted">
            Votes: {sideNames(bet, "A", me)} {votes("A")} · {sideNames(bet, "B", me)} {votes("B")}
          </p>
        )}
      </div>
      {result.proof_url && <Proof path={result.proof_url} />}

      {bet.status === "awaiting_result" &&
        (mine && proposer && mine.side !== proposer.side ? (
          <ActionForm
            action={answerResult.bind(null, bet.id)}
            hint="Confirming settles the bet. Disputing sends it to a group vote."
            buttons={[
              { value: "dispute", label: "Dispute" },
              { value: "confirm", label: "Confirm", primary: true },
            ]}
          />
        ) : (
          <Notice>Waiting for the other side to confirm or dispute.</Notice>
        ))}

      {bet.status === "disputed" &&
        (mine ? (
          <Notice>The rest of the group is voting. Majority wins.</Notice>
        ) : myVote ? (
          <Notice>You voted. Waiting for the others.</Notice>
        ) : (
          <ActionForm
            action={castVote.bind(null, bet.id)}
            hint="Who actually won? You get one vote."
            buttons={(["A", "B"] as const).map((side) => ({
              value: side,
              label: sideNames(bet, side, me),
            }))}
          />
        ))}
    </>
  );
}

async function Comments({ betId, me }: { betId: string; me: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("id, user_id, body, created_at, profiles(display_name)")
    .eq("bet_id", betId)
    .order("created_at", { ascending: false });

  return (
    <>
      <Heading>Trash talk</Heading>
      <CommentForm betId={betId} />
      {error ? (
        <Notice>Couldn&apos;t load the comments.</Notice>
      ) : !data.length ? (
        <Empty>No comments yet.</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
          {data.map((c) => (
            <li key={c.id} className="py-3">
              <p className="flex justify-between gap-3 text-xs text-muted">
                <strong className="break-words">
                  {(c.profiles as unknown as { display_name: string } | null)?.display_name}
                </strong>
                <LocalTime iso={c.created_at} />
              </p>
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
              {c.user_id === me && (
                <form
                  action={async () => {
                    "use server";
                    await deleteComment(c.id);
                  }}
                >
                  <button className="text-xs font-bold text-muted underline">Delete</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

async function BetContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  const bet = await getBet(id);
  if (!bet) notFound();
  const entries = (await getEntries()) ?? [];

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
        <Notice tone="good">
          Terms locked <LocalTime iso={bet.locked_at} />. Nobody can edit them now.
        </Notice>
      ) : (
        bet.status === "pending" && (
          <Notice>
            {expired
              ? "Nobody can accept this any more: the deadline passed first."
              : "Not locked yet. It locks when everyone accepts."}
          </Notice>
        )
      )}

      {canAnswer && (
        <ActionForm
          action={respondToBet.bind(null, bet.id)}
          hint="Accepting locks your side of the terms for good."
          buttons={[
            { value: "decline", label: "Decline" },
            { value: "accept", label: "Accept", primary: true },
          ]}
        />
      )}

      <ResultSection bet={bet} me={user.id} />

      <Heading>Who&apos;s in</Heading>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
        {bet.participants.map((p) => (
          <li key={p.user_id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 break-words">
                {p.display_name}
                {p.user_id === user.id && <span className="text-muted">(you)</span>}
                {overdue(entries, p.user_id, DEADBEAT_DAYS).length > 0 && <DeadbeatBadge />}
              </span>
              <span className="block text-xs text-muted">
                Payback rate: {paybackRate(entries, p.user_id)}
              </span>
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

      <Comments betId={bet.id} me={user.id} />
    </>
  );
}

export default function BetPage({ params }: PageProps<"/bets/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <BetContent params={params} />
    </Suspense>
  );
}
