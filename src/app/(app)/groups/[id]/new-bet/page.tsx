import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NewBetForm } from "@/components/new-bet-form";
import { getGroup } from "@/lib/groups";
import { getMe } from "@/lib/profile";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getMe();
  const group = await getGroup(id);
  if (!group) notFound();
  const opponents = group.members.filter((m) => m.user_id !== user.id);

  return (
    <>
      <Link href={`/groups/${group.id}`} className="self-start text-sm font-bold text-muted">
        ‹ {group.name}
      </Link>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">New bet</h1>
      {opponents.length ? (
        <NewBetForm groupId={group.id} opponents={opponents} />
      ) : (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">
          You&apos;re the only one here. Share the invite code{" "}
          <strong className="select-all">{group.invite_code}</strong> first.
        </p>
      )}
    </>
  );
}

export default function NewBetPage({ params }: PageProps<"/groups/[id]/new-bet">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
      <Content params={params} />
    </Suspense>
  );
}
