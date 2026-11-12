import type { Metadata } from "next";
import { Suspense } from "react";
import { logOut } from "@/app/actions/auth";
import { ProfileForm } from "@/components/profile-form";
import { getMe } from "@/lib/profile";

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
      {/* Record, payback rate and badges come in step 7. */}
      <ProfileForm profile={profile} />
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
