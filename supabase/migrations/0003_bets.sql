-- Step 4: bets. Create, accept or decline, then lock.
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table public.bets (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  terms text not null check (char_length(terms) between 1 and 500),
  stake_type text not null check (stake_type in ('money', 'favor')),
  stake_amount numeric(8, 2),
  stake_description text check (char_length(stake_description) between 1 and 120),
  deadline timestamptz not null,
  status text not null default 'pending' check (status in
    ('pending', 'locked', 'awaiting_result', 'disputed', 'settled', 'declined', 'cancelled')),
  locked_at timestamptz,
  winner_side text check (winner_side in ('A', 'B')),
  category text not null default 'general' check (category in ('general', 'sports')),
  created_at timestamptz not null default now(),
  -- Money bets have an amount, favor bets have a description, never both.
  check (
    (stake_type = 'money' and stake_amount is not null and stake_amount > 0
      and stake_description is null)
    or (stake_type = 'favor' and stake_description is not null and stake_amount is null)
  )
);

create table public.bet_participants (
  bet_id uuid not null references public.bets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text not null check (side in ('A', 'B')),
  accepted_at timestamptz,
  primary key (bet_id, user_id)
);

create index bets_group_id_idx on public.bets (group_id);
create index bet_participants_user_id_idx on public.bet_participants (user_id);

alter table public.bets enable row level security;
alter table public.bet_participants enable row level security;

grant select on public.bets, public.bet_participants to authenticated;

create policy "Members can read their group's bets"
  on public.bets for select to authenticated
  using (public.is_group_member(group_id));

create policy "Members can read who is in a bet"
  on public.bet_participants for select to authenticated
  using (exists (select 1 from public.bets b where b.id = bet_id));

-- The lock: once a bet is locked its terms can never change, no matter who or
-- what is doing the update.
create function public.protect_locked_bet()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.locked_at is not null then
    if row(new.group_id, new.created_by, new.title, new.terms, new.stake_type,
           new.stake_amount, new.stake_description, new.deadline, new.category,
           new.created_at, new.locked_at)
       is distinct from
       row(old.group_id, old.created_by, old.title, old.terms, old.stake_type,
           old.stake_amount, old.stake_description, old.deadline, old.category,
           old.created_at, old.locked_at)
       or new.status in ('pending', 'declined')
    then
      raise exception 'bet_locked';
    end if;
  end if;
  return new;
end;
$$;

create trigger protect_locked_bet
  before update on public.bets
  for each row execute function public.protect_locked_bet();

-- Who is on which side is part of the terms too.
create function public.protect_locked_participants()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.bets where id = new.bet_id and locked_at is not null) then
    raise exception 'bet_locked';
  end if;
  return new;
end;
$$;

create trigger protect_locked_participants
  before insert or update on public.bet_participants
  for each row execute function public.protect_locked_participants();

-- No insert or update policies: these two functions are the only way in.
-- The creator is side A and has accepted by creating it. Opponents are side B.
create function public.create_bet(
  p_group uuid,
  p_title text,
  p_terms text,
  p_stake_type text,
  p_amount numeric,
  p_favor text,
  p_deadline timestamptz,
  p_opponents uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null or not public.is_group_member(p_group) then
    raise exception 'not_a_member';
  end if;
  if coalesce(cardinality(p_opponents), 0) = 0 or me = any (p_opponents) then
    raise exception 'bad_opponents';
  end if;
  if exists (
    select 1 from unnest(p_opponents) as o(id)
    where not exists (
      select 1 from public.group_members m where m.group_id = p_group and m.user_id = o.id
    )
  ) then
    raise exception 'bad_opponents';
  end if;
  if p_deadline is null or p_deadline <= now() then
    raise exception 'deadline_passed';
  end if;

  insert into public.bets
    (group_id, created_by, title, terms, stake_type, stake_amount, stake_description, deadline)
  values (
    p_group, me, trim(p_title), trim(p_terms), p_stake_type,
    case when p_stake_type = 'money' then p_amount end,
    case when p_stake_type = 'favor' then trim(p_favor) end,
    p_deadline
  )
  returning id into new_id;

  insert into public.bet_participants (bet_id, user_id, side, accepted_at)
  values (new_id, me, 'A', now());

  insert into public.bet_participants (bet_id, user_id, side)
  select distinct new_id, o.id, 'B' from unnest(p_opponents) as o(id);

  return new_id;
end;
$$;

create function public.respond_to_bet(p_bet uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bet public.bets;
begin
  -- "for update" makes two people accepting at once take turns.
  select * into bet from public.bets where id = p_bet for update;

  if bet.id is null or not exists (
    select 1 from public.bet_participants
    where bet_id = p_bet and user_id = me and accepted_at is null
  ) then
    raise exception 'not_your_bet';
  end if;
  if bet.status <> 'pending' then
    raise exception 'not_pending';
  end if;

  if not p_accept then
    update public.bets set status = 'declined' where id = p_bet;
    return;
  end if;

  if bet.deadline <= now() then
    raise exception 'deadline_passed';
  end if;

  update public.bet_participants set accepted_at = now() where bet_id = p_bet and user_id = me;

  if not exists (
    select 1 from public.bet_participants where bet_id = p_bet and accepted_at is null
  ) then
    update public.bets set status = 'locked', locked_at = now() where id = p_bet;
  end if;
end;
$$;

revoke execute on function
  public.create_bet(uuid, text, text, text, numeric, text, timestamptz, uuid[]),
  public.respond_to_bet(uuid, boolean)
  from public, anon;
grant execute on function
  public.create_bet(uuid, text, text, text, numeric, text, timestamptz, uuid[]),
  public.respond_to_bet(uuid, boolean)
  to authenticated;
