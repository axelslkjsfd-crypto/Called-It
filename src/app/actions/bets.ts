"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/actions/auth";

// Messages raised by the database functions, in plain English.
const MESSAGES: Record<string, string> = {
  not_a_member: "You're not in this group.",
  bad_opponents: "Pick at least one person from this group.",
  deadline_passed: "That deadline has already passed.",
  not_your_bet: "There's nothing for you to answer on this bet.",
  not_pending: "This bet is no longer waiting for an answer.",
};

function explain(error: { code?: string; message: string }, what: string) {
  const known = Object.keys(MESSAGES).find((key) => error.message.includes(key));
  if (known) return MESSAGES[known];
  console.error(what, error);
  return `${what} (${error.code}: ${error.message})`;
}

export async function createBet(
  groupId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const title = text("title");
  const terms = text("terms");
  const stakeType = text("stake_type") === "favor" ? "favor" : "money";
  const amount = Number(text("amount"));
  const favor = text("favor");
  const deadline = text("deadline");
  const opponents = formData.getAll("opponents").map(String);

  if (!title || title.length > 80) return { error: "Give the bet a title (up to 80 characters)." };
  if (!terms || terms.length > 500) return { error: "Spell out the terms (up to 500 characters)." };
  if (!opponents.length) return { error: "Pick who you're betting against." };
  if (stakeType === "money" && !(amount >= 0.01 && amount <= 10000))
    return { error: "Enter an amount between $0.01 and $10,000." };
  if (stakeType === "favor" && (!favor || favor.length > 120))
    return { error: "Say what the loser owes (up to 120 characters)." };
  if (!deadline) return { error: "Pick a deadline." };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_bet", {
    p_group: groupId,
    p_title: title,
    p_terms: terms,
    p_stake_type: stakeType,
    p_amount: stakeType === "money" ? amount : null,
    p_favor: stakeType === "favor" ? favor : null,
    p_deadline: deadline,
    p_opponents: opponents,
  });
  if (error) return { error: explain(error, "Couldn't create the bet.") };

  revalidatePath("/", "layout");
  redirect(`/bets/${id}`);
}

export async function respondToBet(
  betId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const accept = formData.get("answer") === "accept";
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_bet", { p_bet: betId, p_accept: accept });
  if (error) return { error: explain(error, "Couldn't save your answer.") };

  revalidatePath("/", "layout");
  return undefined;
}
