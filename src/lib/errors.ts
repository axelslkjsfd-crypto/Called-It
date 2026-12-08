// Messages raised by the database functions, in plain English.
const MESSAGES: Record<string, string> = {
  not_a_member: "You're not in this group.",
  bad_opponents: "Pick at least one person from this group.",
  deadline_passed: "That deadline has already passed.",
  not_your_bet: "There's nothing for you to do on this bet.",
  not_pending: "This bet is no longer waiting for an answer.",
  not_locked: "A result can't be proposed for this bet right now.",
  too_early: "You can propose a result after the deadline.",
  bad_proof: "That photo couldn't be attached.",
  not_waiting: "This result has already been answered.",
  not_disputed: "Voting on this bet is closed.",
  cant_vote: "Only group members who aren't in the bet can vote.",
  already_voted: "You've already voted.",
  nothing_to_pay: "There's nothing left to mark as paid.",
  nothing_to_confirm: "There's nothing waiting for you to confirm.",
  amount_changed: "The balance changed. Reload and check the new amount.",
  not_even: "These debts no longer cancel out. Reload to see the balance.",
};

export function explain(error: { code?: string; message: string }, what: string) {
  const known = Object.keys(MESSAGES).find((key) => error.message.includes(key));
  if (known) return MESSAGES[known];
  console.error(what, error);
  return `${what} (${error.code}: ${error.message})`;
}
