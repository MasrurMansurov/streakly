-- Streakly Lab, stage 2 phase A: nothing visible changes.
--
--  1. Each experiment row carries its own season (a snapshot of the protocol
--     at join time): dates, outcome, lag, block length. The analysis, Today and
--     the evening push read only this row. A "fixed" protocol (the January
--     pilot) copies its dates; a "rolling" one starts on the night you join.
--     The database fills it in — never the client (like the seed).
--  2. One experiment at a time per person, enforced here: every protocol reads
--     the same morning rating, so two overlapping seasons would share outcomes.
--  3. A protocol nobody has used can still change; once someone has, it can't
--     (a changed protocol is a new slug).
-- The January pilot is unchanged: its rows get exactly 1–31 January.

create extension if not exists btree_gist with schema extensions;

-- protocols: fixed (one season for everyone) or rolling (a season starts when you join)
alter table public.protocols
  add column mode text not null default 'fixed' check (mode in ('fixed', 'rolling')),
  add column season_days smallint check (season_days between 14 and 62),
  alter column season_start drop not null,
  alter column season_end drop not null,
  alter column join_until drop not null;
alter table public.protocols drop constraint protocols_check;
alter table public.protocols add constraint protocols_shape check (
  case mode
    when 'fixed' then season_start is not null and season_end > season_start
                      and join_until between season_start - 60 and season_end and season_days is null
    else season_days is not null and season_start is null and season_end is null and join_until is null
  end
);

-- the season, snapshot on the experiment row
alter table public.experiments
  add column season_start date,
  add column season_end   date,
  add column outcome      text check (outcome in ('energy', 'mood')),
  add column outcome_lag  smallint check (outcome_lag in (0, 1)),
  add column block_days   smallint check (block_days between 1 and 7);

update public.experiments e
set season_start = p.season_start, season_end = p.season_end, outcome = p.outcome, outcome_lag = p.outcome_lag, block_days = p.block_days
from public.protocols p
where p.slug = e.protocol;

alter table public.experiments
  alter column season_start set not null,
  alter column season_end set not null,
  alter column outcome set not null,
  alter column outcome_lag set not null,
  alter column block_days set not null,
  add constraint experiments_season check (season_end > season_start);

create function public.experiments_fill_season()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.protocols;
begin
  select * into p from public.protocols where slug = new.protocol;
  if p.slug is null then
    raise exception 'unknown protocol' using errcode = '23503';
  end if;
  new.outcome := p.outcome;
  new.outcome_lag := p.outcome_lag;
  new.block_days := p.block_days;
  if p.mode = 'fixed' then
    new.season_start := p.season_start;
    new.season_end := p.season_end;
  else
    -- a rolling season starts tonight
    new.season_start := new.joined_on;
    new.season_end := new.joined_on + p.season_days - 1;
  end if;
  return new;
end;
$$;
revoke execute on function public.experiments_fill_season() from public, anon, authenticated;
create trigger experiments_fill_season before insert on public.experiments
  for each row execute function public.experiments_fill_season();

-- one at a time: seasons (with the morning after the last night) never overlap for a person
alter table public.experiments
  add constraint experiments_one_at_a_time
  exclude using gist (user_id with =, daterange(season_start, season_end + outcome_lag, '[]') with &&);

-- a protocol that has experiments is frozen
create function public.protocols_frozen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.experiments where protocol = old.slug) then
    raise exception 'protocol % is in use: make a new one instead', old.slug using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke execute on function public.protocols_frozen() from public, anon, authenticated;
create trigger protocols_frozen before update on public.protocols
  for each row execute function public.protocols_frozen();

-- joining: a fixed protocol until its join_until; a rolling one any day
drop policy "experiments: join" on public.experiments;
create policy "experiments: join" on public.experiments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and joined_on between current_date - 1 and current_date + 1
    and exists (
      select 1 from public.protocols p
      where p.slug = protocol and (p.mode = 'rolling' or joined_on <= p.join_until)
    )
  );

-- "did it happen?" for a night of my own season (from the row's snapshot now)
create or replace function public.owns_experiment_night(p_experiment uuid, p_night date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.experiments e
    where e.id = p_experiment and e.user_id = (select auth.uid())
      and p_night between greatest(e.season_start, e.joined_on) and least(e.season_end, current_date + 1)
  );
$$;
