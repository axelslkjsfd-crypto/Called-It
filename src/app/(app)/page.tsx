import { Suspense } from "react";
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
      <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
        You&apos;re all caught up.
      </p>

      <h2 className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">Your groups</h2>
      <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
        You&apos;re not in any groups yet.
      </p>
    </>
  );
}
