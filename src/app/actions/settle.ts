"use server";

import { revalidatePath } from "next/cache";
import { explain } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/actions/auth";

// Every one of these is a database function that checks who is allowed to do it.
async function call(fn: string, args: object, what: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: explain(error, what) };
  revalidatePath("/", "layout");
  return undefined;
}

export async function proposeResult(betId: string, side: "A" | "B", proof: string | null) {
  return call(
    "propose_result",
    { p_bet: betId, p_side: side, p_proof: proof },
    "Couldn't send the result.",
  );
}

export async function answerResult(betId: string, _: FormState, formData: FormData) {
  return call(
    "answer_result",
    { p_bet: betId, p_agree: formData.get("answer") === "confirm" },
    "Couldn't save your answer.",
  );
}

export async function castVote(betId: string, _: FormState, formData: FormData) {
  return call(
    "cast_vote",
    { p_bet: betId, p_side: formData.get("answer") === "B" ? "B" : "A" },
    "Couldn't save your vote.",
  );
}

export async function markPaid(otherId: string, amount: number) {
  return call("mark_paid", { p_other: otherId, p_amount: amount }, "Couldn't mark it paid.");
}

export async function confirmReceived(otherId: string, amount: number) {
  return call("confirm_received", { p_other: otherId, p_amount: amount }, "Couldn't confirm.");
}

export async function clearEven(otherId: string) {
  return call("clear_even", { p_other: otherId }, "Couldn't clear it.");
}

export async function favorDone(entryId: string) {
  return call("favor_done", { p_entry: entryId }, "Couldn't mark it done.");
}

export async function favorConfirm(entryId: string) {
  return call("favor_confirm", { p_entry: entryId }, "Couldn't confirm.");
}

export async function addComment(betId: string, _: FormState, formData: FormData) {
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "Write something first." };
  if (body.length > 500) return { error: "Keep it under 500 characters." };

  const supabase = await createClient();
  const { error } = await supabase.from("comments").insert({ bet_id: betId, body });
  if (error) return { error: explain(error, "Couldn't post the comment.") };
  revalidatePath(`/bets/${betId}`);
  return undefined;
}

export async function deleteComment(commentId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("comments").delete().eq("id", commentId);
  if (error) return { error: explain(error, "Couldn't delete the comment.") };
  revalidatePath("/", "layout");
  return undefined;
}
