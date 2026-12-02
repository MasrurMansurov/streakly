-- Surprise rewards (growth plan 4.3): now and then, right after a check-in, a
-- new banner or accent for the profile. Never announced in advance: no locked
-- tiles, no progress bar, no "N more days to…". Nothing people already have
-- is taken away — the eight banners and eight accents stay free for everyone.
--
-- Who gets one is decided here, not in the browser:
--   * after a check-in for today, by someone with 7+ days of check-ins (not a guest)
--   * at most one every 21 days (the seven items last about half a year)
--   * on about 1 in 5 of those days — a fixed draw per person and day, so
--     checking in again (or another tab) can't re-roll it
--   * the next item is a fixed per-person order of the ones not owned yet
-- Choosing a reward item for the profile needs owning it (trigger below).

-- the reward items; keep in sync with REWARD_BANNERS / REWARD_ACCENTS in src/lib/profile-style.ts (a test checks)
alter table public.profiles drop constraint profiles_banner_check;
alter table public.profiles add constraint profiles_banner_check check (banner in (
  'aurora', 'sunset', 'ocean', 'forest', 'berry', 'ember', 'midnight', 'mono',
  'harbor', 'plum', 'cocoa', 'ink'));
alter table public.profiles drop constraint profiles_accent_check;
alter table public.profiles add constraint profiles_accent_check check (accent in (
  'emerald', 'sky', 'violet', 'rose', 'amber', 'orange', 'teal', 'slate',
  'lime', 'fuchsia', 'indigo'));

create table public.profile_rewards (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  item     text not null check (item in (
    'banner:harbor', 'banner:plum', 'banner:cocoa', 'banner:ink',
    'accent:lime', 'accent:fuchsia', 'accent:indigo')),
  given_on date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item)
);
alter table public.profile_rewards enable row level security;
-- read your own; only grant_surprise() writes
create policy "profile_rewards: read own" on public.profile_rewards for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.profile_rewards to authenticated;

create function public.grant_surprise(p_today date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := least(p_today, current_date + 1); -- never later than the real date (+1 for time zones ahead of UTC)
  prize text;
begin
  if me is null or public.is_guest() then return null; end if;
  if not exists (select 1 from public.habit_logs where user_id = me and log_date = today) then return null; end if;
  if (select count(distinct log_date) from public.habit_logs where user_id = me) < 7 then return null; end if;
  if exists (select 1 from public.profile_rewards where user_id = me and given_on > today - 21) then return null; end if;
  -- the day's draw: about 1 in 5, the same answer all day
  if abs(hashtext(me::text || ':' || today::text)) % 5 <> 0 then return null; end if;

  select i into prize
  from unnest(array['banner:harbor', 'banner:plum', 'banner:cocoa', 'banner:ink',
                    'accent:lime', 'accent:fuchsia', 'accent:indigo']) as i
  where not exists (select 1 from public.profile_rewards r where r.user_id = me and r.item = i)
  order by hashtext(me::text || ':' || i)
  limit 1;
  if prize is null then return null; end if;

  insert into public.profile_rewards (user_id, item, given_on) values (me, prize, today)
  on conflict do nothing;
  return prize;
end;
$$;
revoke execute on function public.grant_surprise(date) from public, anon;
grant execute on function public.grant_surprise(date) to authenticated;

-- a reward banner or accent can be chosen only by someone who has it
create function public.profiles_reward_owned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.banner in ('harbor', 'plum', 'cocoa', 'ink') and new.banner is distinct from old.banner
     and not exists (select 1 from public.profile_rewards where user_id = new.id and item = 'banner:' || new.banner) then
    raise exception 'this banner is not yours yet' using errcode = '42501';
  end if;
  if new.accent in ('lime', 'fuchsia', 'indigo') and new.accent is distinct from old.accent
     and not exists (select 1 from public.profile_rewards where user_id = new.id and item = 'accent:' || new.accent) then
    raise exception 'this accent is not yours yet' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.profiles_reward_owned() from public, anon, authenticated;
create trigger profiles_reward_owned before update of banner, accent on public.profiles
  for each row execute function public.profiles_reward_owned();
