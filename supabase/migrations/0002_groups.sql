-- Step 3: groups and invite codes.
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique check (invite_code ~ '^[A-Z2-9]{6}$'),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_id_idx on public.group_members (user_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

grant select on public.groups, public.group_members to authenticated;

-- These two helpers run as the database owner so the policies below can look at
-- group_members without the policy on group_members calling itself forever.
create function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid())
  );
$$;

create function public.shares_group_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = other
  );
$$;

create policy "Members can read their groups"
  on public.groups for select to authenticated
  using (public.is_group_member(id));

create policy "Members can read the member list"
  on public.group_members for select to authenticated
  using (public.is_group_member(group_id));

create policy "Group mates can read each other's profiles"
  on public.profiles for select to authenticated
  using (public.shares_group_with(id));

-- No insert policies: the only ways to add a group or a member are the two
-- functions below, so nobody can add themselves to a group without its code.
create function public.create_group(group_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  -- No 0/O or 1/I, so codes are easy to read out loud.
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  new_id uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into code
      from generate_series(1, 6);

    insert into public.groups (name, invite_code, created_by)
    values (trim(group_name), code, me)
    on conflict (invite_code) do nothing
    returning id into new_id;

    exit when new_id is not null;
  end loop;

  insert into public.group_members (group_id, user_id) values (new_id, me);
  return new_id;
end;
$$;

create function public.join_group(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  gid uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  select id into gid from public.groups where invite_code = upper(trim(code));
  if gid is null then
    raise exception 'invalid_code';
  end if;

  insert into public.group_members (group_id, user_id)
  values (gid, me)
  on conflict do nothing;
  return gid;
end;
$$;

revoke execute on function public.create_group(text), public.join_group(text) from public, anon;
grant execute on function public.create_group(text), public.join_group(text) to authenticated;
