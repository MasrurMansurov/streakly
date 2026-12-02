-- Open challenges: one link, anyone with an account joins, no owner.
--
-- The first one is "January: never miss twice" (1–31 January 2027). It belongs
-- to Streakly, not to an account — owner_id is null — so deleting any profile
-- can never take everyone's January with it. Only a migration creates them.
--
-- Privacy: strangers are in the same challenge, so they never see each other's
-- habits or check-in days. The board (public_challenge_board) gives a place, a
-- day count and a name — the name only for public profiles, "a member" otherwise.
-- Friends' challenges (my_challenges) are unchanged and leave open ones out.
--
-- Additive on purpose: the code that is live today keeps working unchanged.

alter table public.challenges
  alter column owner_id drop not null,
  add column is_public boolean not null default false,
  add column slug text unique check (slug is null or slug ~ '^[a-z0-9-]{3,40}$');
alter table public.challenges
  add constraint challenges_public_shape check (is_public = (slug is not null) and (not is_public or owner_id is null));

-- people can't make open challenges from the app (a restrictive policy on top of "create own")
create policy "challenges: no open ones from clients"
  on public.challenges as restrictive for insert to authenticated
  with check (not is_public);

-- open challenges are readable by anyone signed in (the join page also works signed out, via the board function)
create policy "challenges: open ones are visible"
  on public.challenges for select to authenticated
  using (is_public);

-- "members see each other" stays for friends' challenges only; in an open one you see your own row
create or replace function public.is_challenge_member(p_challenge uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.challenge_members m
    join public.challenges c on c.id = m.challenge_id
    where m.challenge_id = p_challenge and m.user_id = (select auth.uid()) and not c.is_public
  );
$$;

-- the six-person limit is for friends' challenges
create or replace function public.challenge_members_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not (select c.is_public from public.challenges c where c.id = new.challenge_id)
     and (select count(*) from public.challenge_members where challenge_id = new.challenge_id) >= 6 then
    raise exception 'a challenge has at most 6 members';
  end if;
  return new;
end;
$$;

-- join an open challenge yourself, with one of your own active daily habits, before it ends
-- (guests are still stopped by the restrictive "guests: no challenge members" policy)
create policy "challenge_members: join an open challenge"
  on public.challenge_members for insert to authenticated
  with check (
    user_id = (select auth.uid()) and status = 'joined'
    and exists (select 1 from public.challenges c where c.id = challenge_id and c.is_public and c.end_date >= current_date)
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid()) and h.archived_at is null and h.target_per_week = 7
    )
  );

-- friends' challenges only (an open one has its own board below)
create or replace function public.my_challenges(p_today date)
returns table (
  challenge_id uuid,
  title text,
  stake text,
  start_date date,
  end_date date,
  i_own boolean,
  member_id uuid,
  is_me boolean,
  username text,
  name text,
  avatar_url text,
  status text,
  habit_name text,
  habit_color text,
  score integer,
  done_today boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.title, c.stake, c.start_date, c.end_date, c.owner_id = (select auth.uid()),
         m.user_id, m.user_id = (select auth.uid()),
         p.username, coalesce(p.display_name, p.username), p.avatar_url,
         m.status, h.name, h.color,
         coalesce((select count(distinct l.log_date)::int from public.habit_logs l
                   where l.habit_id = m.habit_id and l.log_date between c.start_date and least(c.end_date, p_today)), 0),
         exists (select 1 from public.habit_logs l where l.habit_id = m.habit_id and l.log_date = p_today)
  from public.challenges c
  join public.challenge_members m on m.challenge_id = c.id
  join public.profiles p on p.id = m.user_id
  left join public.habits h on h.id = m.habit_id
  where not c.is_public
    and exists (select 1 from public.challenge_members me where me.challenge_id = c.id and me.user_id = (select auth.uid()))
    and c.end_date >= p_today - 7   -- finished challenges stay visible for a week (results, rematch)
  order by c.end_date desc, c.created_at desc;
$$;

-- The board of an open challenge, for anyone (also signed out).
--   days        — days with a check-in of the member's habit inside the challenge so far
--   missed_twice — two days in a row without one (from the day after joining, up to yesterday;
--                  vacation days and repaired days are not misses — today is still open)
--   name        — public profiles only; null means "a member"
-- Returns the top 20 and, if the caller is a member, their own row (is_me).
create function public.public_challenge_board(p_slug text, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select id, start_date, end_date from public.challenges where slug = p_slug and is_public
  ),
  -- never later than the real date (+1 for time zones ahead of UTC)
  t as (select least(p_today, current_date + 1) as today),
  m as (
    select mem.user_id, mem.habit_id, mem.joined_at,
           -- misses count from the day after joining (a join late in the evening is not a miss)
           greatest(c.start_date, (mem.joined_at at time zone 'utc')::date + 1) as from_day,
           least(c.end_date, (select today from t)) as to_day,
           least(c.end_date, (select today from t) - 1) as closed_day  -- today is still open
    from public.challenge_members mem join c on c.id = mem.challenge_id
    where mem.status = 'joined'
  ),
  scored as (
    select m.user_id,
           (select count(distinct l.log_date)::int from public.habit_logs l, c
             where l.habit_id = m.habit_id and l.log_date between c.start_date and m.to_day) as days,
           exists (
             select 1 from generate_series(m.from_day, m.closed_day - 1, interval '1 day') g(d)
             where not exists (select 1 from public.habit_logs l where l.habit_id = m.habit_id and l.log_date in (g.d::date, g.d::date + 1))
               and not exists (select 1 from public.pauses p where p.user_id = m.user_id and p.start_date <= g.d::date + 1 and p.end_date >= g.d::date)
               and not exists (select 1 from public.habit_repairs r where r.habit_id = m.habit_id and r.day in (g.d::date, g.d::date + 1))
           ) as missed_twice,
           m.joined_at
    from m
  ),
  ranked as (
    select s.*, rank() over (order by s.days desc) as place,
           row_number() over (order by s.days desc, s.joined_at) as n,
           case when p.is_public then coalesce(p.display_name, p.username) end as name
    from scored s join public.profiles p on p.id = s.user_id
  )
  select case when not exists (select 1 from c) then null else jsonb_build_object(
    'start_date', (select start_date from c),
    'end_date', (select end_date from c),
    'members', (select count(*) from ranked),
    'board', coalesce((
      select jsonb_agg(jsonb_build_object(
               'place', r.place, 'name', r.name, 'days', r.days,
               'missed_twice', r.missed_twice, 'is_me', coalesce(r.user_id = (select auth.uid()), false))
             order by r.n)
      from ranked r where r.n <= 20 or r.user_id = (select auth.uid())
    ), '[]'::jsonb)
  ) end;
$$;
revoke execute on function public.public_challenge_board(text, date) from public;
grant execute on function public.public_challenge_board(text, date) to anon, authenticated;

-- growth events for stage 4 (keep in sync with EVENTS in src/app/actions/analytics.ts — a test checks)
alter table public.events drop constraint events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'share_opened', 'share_done', 'invite_link_copied', 'invite_opened', 'invite_accepted',
  'wrapped_viewed', 'wrapped_shared', 'demo_started', 'demo_converted',
  'open_challenge_joined', 'fresh_start_shown', 'fresh_start_acted'));

-- the first one
insert into public.challenges (owner_id, title, start_date, end_date, is_public, slug)
values (null, 'January: never miss twice', '2027-01-01', '2027-01-31', true, 'january-2027');
