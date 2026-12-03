-- Streakly Lab: "run it again" that can't half-happen, and deciding on reveal day.
--
-- Found on a rolled-back copy before anyone used it:
--  1. On the reveal day (the morning after the last night) the old run still
--     holds the person until that morning, so a new run starting today overlaps
--     it (one at a time → 23P01). The app wrote the decision "repeat" first and
--     then failed to join: a decision without a new run, and a page saying
--     "a new season starts tonight". Now one function does both, in one
--     transaction, and starts the new season on the first free night.
--  2. The decide policy compared with the server's UTC date: east of UTC, early
--     on the last day, people saw the result and got "not over yet". Same ±1-day
--     tolerance as joining now (the app shows the buttons only after the reveal).

drop policy "experiments: decide" on public.experiments;
create policy "experiments: decide" on public.experiments for update to authenticated
  using (user_id = (select auth.uid()) and current_date >= season_end)
  with check (user_id = (select auth.uid()));

-- Run my latest run of a protocol again: the new run first, the decision after,
-- both or neither. Returns the night the new season starts.
create function public.repeat_experiment(p_slug text, p_today date)
returns date
language plpgsql
security invoker
set search_path = ''
as $$
declare
  last public.experiments;
  starts date;
begin
  select * into last from public.experiments
  where user_id = (select auth.uid()) and protocol = p_slug
  order by season_start desc limit 1;
  if last.id is null then
    raise exception 'nothing to repeat' using errcode = 'P0002';
  end if;
  -- the first night the old run no longer holds (its last morning is over)
  starts := greatest(p_today, last.season_end + last.outcome_lag + 1);
  insert into public.experiments (protocol, joined_on) values (p_slug, starts);
  update public.experiments set decision = 'repeat', decided_at = now() where id = last.id;
  if not found then
    raise exception 'the season is not over yet' using errcode = '42501';
  end if;
  return starts;
end;
$$;
revoke execute on function public.repeat_experiment(text, date) from public, anon;
grant execute on function public.repeat_experiment(text, date) to authenticated;
