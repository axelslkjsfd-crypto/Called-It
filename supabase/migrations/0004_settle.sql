-- Steps 5-8: results and disputes, the ledger, proof photos and comments.
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table public.resolutions (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null unique references public.bets (id) on delete cascade,
  proposed_by uuid not null references public.profiles (id) on delete cascade,
  proposed_winner_side text not null check (proposed_winner_side in ('A', 'B')),
  proof_url text check (char_length(proof_url) <= 200),
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'disputed')),
  created_at timestamptz not null default now()
);

create table public.dispute_votes (
  resolution_id uuid not null references public.resolutions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  vote_side text not null check (vote_side in ('A', 'B')),
  created_at timestamptz not null default now(),
  primary key (resolution_id, user_id)
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references public.bets (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  debtor_id uuid not null references public.profiles (id) on delete cascade,
  creditor_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(8, 2) check (amount > 0),  -- null means the stake is a favor
  description text not null,
  status text not null default 'owed' check (status in ('owed', 'marked_paid', 'confirmed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (debtor_id <> creditor_id),
  unique (bet_id, debtor_id, creditor_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references public.bets (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index ledger_entries_group_id_idx on public.ledger_entries (group_id);
create index comments_bet_id_idx on public.comments (bet_id);

alter table public.resolutions enable row level security;
alter table public.dispute_votes enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.comments enable row level security;

grant select on public.resolutions, public.dispute_votes, public.ledger_entries, public.comments
  to authenticated;
grant insert, delete on public.comments to authenticated;

create policy "Members can read results"
  on public.resolutions for select to authenticated
  using (exists (select 1 from public.bets b where b.id = bet_id));

create policy "Members can read votes"
  on public.dispute_votes for select to authenticated
  using (exists (select 1 from public.resolutions r where r.id = resolution_id));

create policy "Members can read their group's ledger"
  on public.ledger_entries for select to authenticated
  using (public.is_group_member(group_id));

create policy "Members can read comments"
  on public.comments for select to authenticated
  using (exists (select 1 from public.bets b where b.id = bet_id));

create policy "Members can comment as themselves"
  on public.comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.bets b where b.id = bet_id)
  );

create policy "People can delete their own comments"
  on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- Everything below changes money or results, so it only happens through these
-- functions. There are no insert or update policies on those tables.

-- Internal: marks the winner and writes who owes who. The proposer (side A) is
-- matched against each opponent (side B).
create function public.settle_bet(p_bet uuid, p_side text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bets set status = 'settled', winner_side = p_side where id = p_bet;

  insert into public.ledger_entries
    (bet_id, group_id, debtor_id, creditor_id, amount, description)
  select b.id, b.group_id, loser.user_id, winner.user_id, b.stake_amount,
         coalesce(b.stake_description, b.title)
  from public.bets b
  join public.bet_participants winner on winner.bet_id = b.id and winner.side = p_side
  join public.bet_participants loser on loser.bet_id = b.id and loser.side <> p_side
  where b.id = p_bet;
end;
$$;

create function public.propose_result(p_bet uuid, p_side text, p_proof text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bet public.bets;
begin
  select * into bet from public.bets where id = p_bet for update;
  if bet.id is null or not exists (
    select 1 from public.bet_participants where bet_id = p_bet and user_id = me
  ) then
    raise exception 'not_your_bet';
  end if;
  if bet.status <> 'locked' then
    raise exception 'not_locked';
  end if;
  if bet.deadline > now() then
    raise exception 'too_early';
  end if;
  if p_proof is not null and p_proof not like p_bet::text || '/%' then
    raise exception 'bad_proof';
  end if;

  insert into public.resolutions (bet_id, proposed_by, proposed_winner_side, proof_url)
  values (p_bet, me, p_side, p_proof);
  update public.bets set status = 'awaiting_result' where id = p_bet;
end;
$$;

-- Someone on the other side from the proposer agrees or disputes.
create function public.answer_result(p_bet uuid, p_agree boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bet public.bets;
  result public.resolutions;
  my_side text;
  their_side text;
begin
  select * into bet from public.bets where id = p_bet for update;
  if bet.id is null or bet.status <> 'awaiting_result' then
    raise exception 'not_waiting';
  end if;
  select * into result from public.resolutions where bet_id = p_bet;
  select side into my_side from public.bet_participants where bet_id = p_bet and user_id = me;
  select side into their_side from public.bet_participants
    where bet_id = p_bet and user_id = result.proposed_by;
  if my_side is null or my_side = their_side then
    raise exception 'not_your_bet';
  end if;

  if p_agree then
    update public.resolutions set status = 'confirmed' where id = result.id;
    perform public.settle_bet(p_bet, result.proposed_winner_side);
    return;
  end if;

  update public.resolutions set status = 'disputed' where id = result.id;
  -- Only members who aren't in the bet vote. With nobody to vote, no debt.
  if exists (
    select 1 from public.group_members m
    where m.group_id = bet.group_id
      and m.user_id not in (select user_id from public.bet_participants where bet_id = p_bet)
  ) then
    update public.bets set status = 'disputed' where id = p_bet;
  else
    update public.bets set status = 'cancelled' where id = p_bet;
  end if;
end;
$$;

-- Majority of the eligible voters wins. A tie cancels the bet with no debt.
create function public.cast_vote(p_bet uuid, p_side text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bet public.bets;
  result_id uuid;
  voters int;
  for_a int;
  for_b int;
begin
  select * into bet from public.bets where id = p_bet for update;
  if bet.id is null or bet.status <> 'disputed' then
    raise exception 'not_disputed';
  end if;
  if not public.is_group_member(bet.group_id) or exists (
    select 1 from public.bet_participants where bet_id = p_bet and user_id = me
  ) then
    raise exception 'cant_vote';
  end if;

  select id into result_id from public.resolutions where bet_id = p_bet;
  insert into public.dispute_votes (resolution_id, user_id, vote_side)
  values (result_id, me, p_side)
  on conflict do nothing;
  if not found then
    raise exception 'already_voted';
  end if;

  select count(*) into voters from public.group_members m
  where m.group_id = bet.group_id
    and m.user_id not in (select user_id from public.bet_participants where bet_id = p_bet);
  select count(*) filter (where vote_side = 'A'), count(*) filter (where vote_side = 'B')
    into for_a, for_b
  from public.dispute_votes where resolution_id = result_id;

  if for_a * 2 > voters then
    perform public.settle_bet(p_bet, 'A');
  elsif for_b * 2 > voters then
    perform public.settle_bet(p_bet, 'B');
  elsif for_a + for_b >= voters then
    update public.bets set status = 'cancelled' where id = p_bet;
  end if;
end;
$$;

-- Money is settled per person, netted across bets. p_amount is what the screen
-- showed, so a bet settling in the meantime can't change what you agreed to.
create function public.mark_paid(p_other uuid, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ids uuid[];
  net numeric;
begin
  select array_agg(id), sum(case when debtor_id = me then amount else -amount end)
    into ids, net
  from (
    select id, debtor_id, amount from public.ledger_entries
    where amount is not null and status = 'owed'
      and ((debtor_id = me and creditor_id = p_other)
        or (debtor_id = p_other and creditor_id = me))
    for update
  ) e;
  if net is null or net <= 0 then
    raise exception 'nothing_to_pay';
  end if;
  if net <> p_amount then
    raise exception 'amount_changed';
  end if;
  update public.ledger_entries set status = 'marked_paid', paid_at = now() where id = any (ids);
end;
$$;

create function public.confirm_received(p_other uuid, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ids uuid[];
  net numeric;
begin
  select array_agg(id), sum(case when creditor_id = me then amount else -amount end)
    into ids, net
  from (
    select id, creditor_id, amount from public.ledger_entries
    where amount is not null and status = 'marked_paid'
      and ((debtor_id = me and creditor_id = p_other)
        or (debtor_id = p_other and creditor_id = me))
    for update
  ) e;
  if net is null or net <= 0 then
    raise exception 'nothing_to_confirm';
  end if;
  if net <> p_amount then
    raise exception 'amount_changed';
  end if;
  update public.ledger_entries set status = 'confirmed' where id = any (ids);
end;
$$;

-- When debts in both directions cancel to exactly zero, nobody has to pay.
create function public.clear_even(p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ids uuid[];
  net numeric;
begin
  select array_agg(id), sum(case when debtor_id = me then amount else -amount end)
    into ids, net
  from (
    select id, debtor_id, amount from public.ledger_entries
    where amount is not null and status <> 'confirmed'
      and ((debtor_id = me and creditor_id = p_other)
        or (debtor_id = p_other and creditor_id = me))
    for update
  ) e;
  if net is null or net <> 0 then
    raise exception 'not_even';
  end if;
  update public.ledger_entries
    set status = 'confirmed', paid_at = coalesce(paid_at, now())
    where id = any (ids);
end;
$$;

create function public.favor_done(p_entry uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ledger_entries set status = 'marked_paid', paid_at = now()
  where id = p_entry and amount is null and status = 'owed' and debtor_id = auth.uid();
  if not found then
    raise exception 'nothing_to_pay';
  end if;
end;
$$;

create function public.favor_confirm(p_entry uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ledger_entries set status = 'confirmed'
  where id = p_entry and amount is null and status = 'marked_paid' and creditor_id = auth.uid();
  if not found then
    raise exception 'nothing_to_confirm';
  end if;
end;
$$;

revoke execute on function public.settle_bet(uuid, text) from public, anon, authenticated;
revoke execute on function
  public.propose_result(uuid, text, text),
  public.answer_result(uuid, boolean),
  public.cast_vote(uuid, text),
  public.mark_paid(uuid, numeric),
  public.confirm_received(uuid, numeric),
  public.clear_even(uuid),
  public.favor_done(uuid),
  public.favor_confirm(uuid)
  from public, anon;
grant execute on function
  public.propose_result(uuid, text, text),
  public.answer_result(uuid, boolean),
  public.cast_vote(uuid, text),
  public.mark_paid(uuid, numeric),
  public.confirm_received(uuid, numeric),
  public.clear_even(uuid),
  public.favor_done(uuid),
  public.favor_confirm(uuid)
  to authenticated;

-- Proof photos: a private bucket, images only, 5 MB each. Files are stored as
-- <bet id>/<file name>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "Bet participants can upload proof"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proofs' and exists (
      select 1 from public.bet_participants p
      where p.user_id = (select auth.uid()) and p.bet_id::text = (storage.foldername(name))[1]
    )
  );

create policy "Group members can view proof"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'proofs' and exists (
      select 1 from public.bets b where b.id::text = (storage.foldername(name))[1]
    )
  );

notify pgrst, 'reload schema';
