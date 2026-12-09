-- The public demo account (demo@streakly.dev, /u/demo) keeps living.
--
-- README, posts and the landing page send people to the demo; it was seeded
-- once, so after a few quiet days every streak read "a new streak starts
-- today". Once a day this checks the demo in for *yesterday* (today stays
-- open, so a visitor can tap it): a believable pattern, not a perfect one —
-- daily habits about 85% of days and never two misses in a row, the 3×-a-week
-- run on Mon/Wed/Fri (Saturday catches up), plus a mood and energy rating.
-- Deterministic (a hash of habit and day), so a rerun changes nothing.
-- Only the demo user is touched; the events are logged as source 'seed'.

create function public.demo_check_in(p_day date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  demo uuid := (select id from auth.users where email = 'demo@streakly.dev');
  h record;
  roll int;
  done boolean;
  missed_before boolean;
  this_week int;
  added int := 0;
begin
  if demo is null then
    return 0;
  end if;
  perform set_config('streakly.source', 'seed', true);

  for h in
    select id, target_per_week from public.habits
    where user_id = demo and archived_at is null and graduated_at is null and created_at::date <= p_day
  loop
    roll := abs(hashtext(h.id::text || p_day::text)) % 100;
    if h.target_per_week >= 7 then
      missed_before := not exists (select 1 from public.habit_logs where habit_id = h.id and log_date = p_day - 1);
      done := roll < 85 or missed_before; -- never miss twice
    else
      this_week := (select count(*) from public.habit_logs
                    where habit_id = h.id and log_date between p_day - (extract(isodow from p_day)::int - 1) and p_day - 1);
      done := this_week < h.target_per_week
              and ((extract(isodow from p_day) in (1, 3, 5) and roll < 90) or extract(isodow from p_day) = 6);
    end if;
    if done and not exists (select 1 from public.habit_logs where habit_id = h.id and log_date = p_day) then
      insert into public.habit_logs (habit_id, user_id, log_date) values (h.id, demo, p_day);
      added := added + 1;
    end if;
  end loop;

  insert into public.daily_moods (user_id, day, mood, energy)
  values (demo, p_day, 3 + abs(hashtext('mood' || p_day::text)) % 3, 2 + abs(hashtext('energy' || p_day::text)) % 4)
  on conflict (user_id, day) do nothing;

  return added;
end;
$$;
revoke execute on function public.demo_check_in(date) from public, anon, authenticated;

-- every day at 01:30 in Dushanbe (the demo's home time zone), for the day that just ended
select cron.schedule('demo-keep-alive', '30 20 * * *', $$select public.demo_check_in(((now() at time zone 'Asia/Dushanbe')::date - 1))$$);
