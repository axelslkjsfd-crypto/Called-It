-- Demo data for grading: one group with a bet in every state.
-- 1. Sign up demo@calledit.app in the app, and have at least two other accounts.
-- 2. Run this in Supabase's SQL Editor. Running it again resets the demo.
-- The two oldest other accounts play the friends.

do $seed$
declare
  demo uuid;
  f1 uuid;
  f2 uuid;
  g uuid;
  b uuid;
  r uuid;
begin
  select id into demo from auth.users where email = 'demo@calledit.app';
  if demo is null then
    raise exception 'Sign up demo@calledit.app in the app first.';
  end if;
  select id into f1 from public.profiles where id <> demo order by created_at limit 1;
  select id into f2 from public.profiles where id <> demo order by created_at offset 1 limit 1;
  if f2 is null then
    raise exception 'Two other accounts are needed to play the friends.';
  end if;

  -- Removes only the previous demo group (and everything inside it).
  delete from public.groups where created_by = demo and name = 'Cougar House';

  insert into public.groups (name, invite_code, created_by, created_at)
  values (
    'Cougar House',
    translate(upper(substr(md5(random()::text), 1, 6)), '01', 'XY'),
    demo, now() - interval '30 days'
  )
  returning id into g;
  insert into public.group_members (group_id, user_id) values (g, demo), (g, f1), (g, f2);

  -- Adds a bet between a (side A) and o (side B). Locked unless told otherwise.
  create or replace function pg_temp.add_bet(
    g uuid, a uuid, o uuid, title text, terms text, amount numeric, favor text,
    age interval, due interval, locked boolean default true
  ) returns uuid language plpgsql as $f$
  declare
    id_ uuid;
  begin
    insert into public.bets (group_id, created_by, title, terms, stake_type, stake_amount,
      stake_description, deadline, created_at)
    values (g, a, title, terms, case when amount is null then 'favor' else 'money' end,
      amount, favor, now() + due, now() - age)
    returning id into id_;
    insert into public.bet_participants (bet_id, user_id, side, accepted_at) values
      (id_, a, 'A', now() - age),
      (id_, o, 'B', case when locked then now() - age end);
    if locked then
      update public.bets set status = 'locked', locked_at = now() - age where id = id_;
    end if;
    return id_;
  end;
  $f$;

  -- Waiting for the demo user to accept or decline.
  perform pg_temp.add_bet(g, f1, demo, 'Gym five days straight',
    'I say I will make it to the rec center five days in a row. You say I will not.',
    null, 'Loser buys Cougar Country shakes', interval '2 hours', interval '45 days', false);

  -- Locked and still running.
  b := pg_temp.add_bet(g, demo, f2, 'Cougs win the next game',
    'I say the Cougs win their next football game. You say they lose.',
    10, null, interval '1 day', interval '60 days');
  insert into public.comments (bet_id, user_id, body, created_at) values
    (b, f2, 'Easiest ten dollars of my life.', now() - interval '20 hours'),
    (b, demo, 'Screenshotting this.', now() - interval '19 hours');

  -- Deadline passed: the demo user can say who won (and add a proof photo).
  perform pg_temp.add_bet(g, demo, f1, 'Dishes done by Sunday',
    'I say the sink will be empty by Sunday night. You say it will not.',
    5, null, interval '6 days', interval '-1 day');

  -- A friend proposed a result: the demo user confirms or disputes.
  b := pg_temp.add_bet(g, f2, demo, 'Text back by Friday',
    'I say they text me back by Friday. You say they do not.',
    8, null, interval '5 days', interval '-1 day');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side)
  values (b, f2, 'A');
  update public.bets set status = 'awaiting_result' where id = b;

  -- Disputed between the friends: the demo user is the tie-breaking voter.
  b := pg_temp.add_bet(g, f1, f2, 'Pizza in under 30 minutes',
    'I say the pizza shows up within 30 minutes of ordering. You say it takes longer.',
    6, null, interval '3 days', interval '-2 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, f1, 'A', 'disputed');
  update public.bets set status = 'disputed' where id = b;
  insert into public.comments (bet_id, user_id, body, created_at) values
    (b, f1, 'The tracker said 29 minutes.', now() - interval '2 days'),
    (b, f2, 'The tracker lies. It was 34.', now() - interval '47 hours');

  -- Settled and unpaid for 10 days: friend 2 gets the Deadbeat badge.
  b := pg_temp.add_bet(g, demo, f2, 'Snow before Thanksgiving',
    'I say it snows in Pullman before Thanksgiving. You say it does not.',
    12, null, interval '14 days', interval '-11 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, demo, 'A', 'confirmed');
  perform public.settle_bet(b, 'A');
  update public.ledger_entries set created_at = now() - interval '10 days' where bet_id = b;

  -- Netting: the demo user owes $10 and is owed $4 by the same friend = owes $6.
  b := pg_temp.add_bet(g, f1, demo, 'Mario Kart best of five',
    'I say I win a best of five. You say you do.',
    10, null, interval '7 days', interval '-6 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, f1, 'A', 'confirmed');
  perform public.settle_bet(b, 'A');
  update public.ledger_entries set created_at = now() - interval '5 days' where bet_id = b;

  b := pg_temp.add_bet(g, demo, f1, 'Quiz score over 90',
    'I say I score over 90 on the quiz. You say I do not.',
    4, null, interval '6 days', interval '-5 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, demo, 'A', 'confirmed');
  perform public.settle_bet(b, 'A');
  update public.ledger_entries set created_at = now() - interval '4 days' where bet_id = b;

  -- Already paid and confirmed.
  b := pg_temp.add_bet(g, f2, demo, 'First one to the library',
    'I say I get there first. You say you do.',
    5, null, interval '18 days', interval '-17 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, f2, 'A', 'confirmed');
  perform public.settle_bet(b, 'A');
  update public.ledger_entries
    set status = 'confirmed', created_at = now() - interval '16 days',
        paid_at = now() - interval '15 days'
    where bet_id = b;

  -- A favor marked done: the demo user confirms it.
  b := pg_temp.add_bet(g, demo, f1, 'No phone during study hour',
    'I say you cannot go an hour without checking your phone. You say you can.',
    null, 'Loser buys lunch', interval '4 days', interval '-3 days');
  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, status)
  values (b, demo, 'A', 'confirmed');
  perform public.settle_bet(b, 'A');
  update public.ledger_entries
    set status = 'marked_paid', paid_at = now() - interval '1 day'
    where bet_id = b;

  -- Declined.
  b := pg_temp.add_bet(g, demo, f2, 'Eat ten hot dogs',
    'I say you cannot eat ten hot dogs in one sitting. You say you can.',
    20, null, interval '8 days', interval '2 days', false);
  update public.bets set status = 'declined' where id = b;
end
$seed$;
