import type { Metadata } from "next";
import { Suspense } from "react";
import { logOut } from "@/app/actions/auth";
import { DeadbeatBadge, Notice } from "@/components/kit";
import { ProfileForm } from "@/components/profile-form";
import { getAllBets } from "@/lib/bets";
import { getEntries } from "@/lib/ledger";
import { getMe } from "@/lib/profile";
import { DEADBEAT_DAYS, overdue, paybackRate, record } from "@/lib/stats";

export const metadata: Metadata = { title: "Profile · Called It" };

async function ProfileContent() {
  const { user, profile } = await getMe();
  if (!profile)
    return (
      <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn" role="alert">
        Your profile is missing. Run the profiles SQL in Supabase first.
      </p>
    );

  return (
    <>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid h-16 w-16 place-items-center rounded-full bg-accent font-display text-3xl font-extrabold text-accent-ink"
        >
          {profile.display_name[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {profile.display_name}
          </h1>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </div>
      <Stats userId={user.id} />
      <ProfileForm profile={profile} />
    </>
  );
}

async function Stats({ userId }: { userId: string }) {
  const [bets, entries] = await Promise.all([getAllBets(), getEntries()]);
  if (!bets || !entries) return <Notice>Couldn&apos;t load your stats.</Notice>;

  const { wins, losses } = record(bets, userId);
  const late = overdue(entries, userId, DEADBEAT_DAYS);

  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {[
          ["Record", `${wins}–${losses}`],
          ["Payback rate", paybackRate(entries, userId)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface px-4 py-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-display text-3xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
      {late.length > 0 ? (
        <Notice>
          <DeadbeatBadge /> Your group can see this until you pay what&apos;s more than{" "}
          {DEADBEAT_DAYS} days old.
        </Notice>
      ) : (
        <p className="text-sm text-muted">No badges. Keep it that way.</p>
      )}
    </>
  );
}

export default function ProfilePage() {
  return (
    <>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
        <ProfileContent />
      </Suspense>
      <form action={logOut}>
        <button
          type="submit"
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 font-bold outline-accent"
        >
          Log out
        </button>
      </form>
    </>
  );
}
