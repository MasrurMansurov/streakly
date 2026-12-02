-- Check-in events: an append-only log of every change to a check-in
-- (Streakly Lab stage 1, reports/Новая концепция Streakly.md).
--
-- The report's target is "events are the truth, habit_logs is a projection".
-- Stage 1 deliberately goes the other way round first: habit_logs stays the
-- truth and a trigger appends an event for every change, whoever makes it —
-- the app, the one-tap notification route, a step check-in, demo seeding.
-- No writer changes; nothing about streaks, insights or pushes can break.
-- checkin_projection_mismatches() proves the log rebuilds habit_logs exactly;
-- flipping the direction later (with sync) is safe only while it returns 0.
--
--   kind:   done | mini | undo (a check-in removed)
--   source: app | notification | steps | seed | backfill — for analytics, not
--           proof. A writing function sets it with set_config('streakly.source')
--           (function-level SET of a custom setting needs a superuser here).
--           Demo seeding is told apart by its check-ins dated in the past:
--           every live write gets created_at = now().
--
-- Cascades (deleting a habit, an account, the nightly guest cleanup) write no
-- events: the habit is already gone, and its events go with it.

create table public.checkin_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  habit_id   uuid not null references public.habits (id) on delete cascade,
  day        date not null,
  kind       text not null check (kind in ('done', 'mini', 'undo')),
  source     text not null check (source in ('app', 'notification', 'steps', 'seed', 'backfill')),
  created_at timestamptz not null default now()
);
create index checkin_events_habit_day_idx on public.checkin_events (habit_id, day, id);
create index checkin_events_user_idx on public.checkin_events (user_id, id);

alter table public.checkin_events enable row level security;
create policy "checkin_events: read own" on public.checkin_events for select to authenticated
  using (user_id = (select auth.uid()));
-- only the trigger writes (Supabase grants new tables broadly by default: start from nothing)
revoke all on public.checkin_events from anon, authenticated;
grant select on public.checkin_events to authenticated;

create function public.log_checkin_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  src text := coalesce(nullif(current_setting('streakly.source', true), ''), 'app');
begin
  if src not in ('app', 'notification', 'steps', 'seed', 'backfill') then src := 'app'; end if;
  -- only demo seeding writes check-ins with a created_at in the past
  if tg_op = 'INSERT' and src = 'app' and new.created_at < now() - interval '1 hour' then src := 'seed'; end if;
  if tg_op = 'INSERT' then
    insert into public.checkin_events (user_id, habit_id, day, kind, source)
    values (new.user_id, new.habit_id, new.log_date, case when new.is_mini then 'mini' else 'done' end, src);
  elsif tg_op = 'UPDATE' then
    if new.is_mini is distinct from old.is_mini then
      insert into public.checkin_events (user_id, habit_id, day, kind, source)
      values (new.user_id, new.habit_id, new.log_date, case when new.is_mini then 'mini' else 'done' end, src);
    end if;
  else
    -- a cascade (habit / account / guest deleted): the habit is gone, nothing to log
    if exists (select 1 from public.habits h where h.id = old.habit_id) then
      insert into public.checkin_events (user_id, habit_id, day, kind, source)
      values (old.user_id, old.habit_id, old.log_date, 'undo', src);
    end if;
  end if;
  return null;
end;
$$;
revoke execute on function public.log_checkin_event() from public, anon, authenticated;

create trigger habit_logs_log_event
  after insert or update of is_mini or delete on public.habit_logs
  for each row execute function public.log_checkin_event();

-- step check-ins: the same function as before, now marking where the change comes from
create or replace function public.toggle_habit_step(p_step uuid, p_date date, p_done boolean)
returns text
language plpgsql
set search_path = ''
as $$
declare
  h uuid;
  total int;
  done int;
begin
  perform set_config('streakly.source', 'steps', true);
  select habit_id into h from public.habit_steps where id = p_step;
  if h is null then
    raise exception 'step not found' using errcode = 'P0002';
  end if;
  if p_date > current_date + 1 or p_date < current_date - 8 then
    raise exception 'check-in date out of range' using errcode = '22008';
  end if;

  if p_done then
    insert into public.habit_step_logs (step_id, habit_id, log_date) values (p_step, h, p_date)
    on conflict do nothing;
  else
    delete from public.habit_step_logs where step_id = p_step and log_date = p_date;
  end if;

  select count(*) into total from public.habit_steps where habit_id = h;
  select count(*) into done from public.habit_step_logs where habit_id = h and log_date = p_date;

  if done = 0 then
    delete from public.habit_logs where habit_id = h and log_date = p_date;
    return 'none';
  elsif done >= total then
    insert into public.habit_logs (habit_id, log_date, is_mini) values (h, p_date, false)
    on conflict (habit_id, log_date) do update set is_mini = false;
    return 'full';
  else
    insert into public.habit_logs (habit_id, log_date, is_mini) values (h, p_date, true)
    on conflict (habit_id, log_date) do update set is_mini = true;
    return 'mini';
  end if;
end;
$$;

-- the one-tap check-in from a notification (src/app/api/checkin): same rules as
-- the app (RLS, the date trigger), marked as coming from the notification
create function public.checkin_from_notification(p_habit uuid, p_day date)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  added int;
begin
  perform set_config('streakly.source', 'notification', true);
  insert into public.habit_logs (habit_id, log_date) values (p_habit, p_day)
  on conflict (habit_id, log_date) do nothing;
  get diagnostics added = row_count;
  return added > 0;
end;
$$;
revoke execute on function public.checkin_from_notification(uuid, date) from public, anon;
grant execute on function public.checkin_from_notification(uuid, date) to authenticated;

-- every existing check-in once, as it is now
insert into public.checkin_events (user_id, habit_id, day, kind, source, created_at)
select user_id, habit_id, log_date, case when is_mini then 'mini' else 'done' end, 'backfill', created_at
from public.habit_logs
order by created_at;

-- The invariant: the last event of each (habit, day) — "undo" meaning absent —
-- equals habit_logs exactly (rows and is_mini). Returns the differences; 0 = in sync.
create function public.checkin_projection_mismatches()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  with last as (
    select distinct on (habit_id, day) habit_id, day, kind
    from public.checkin_events
    order by habit_id, day, id desc
  ),
  projected as (
    select habit_id, day, kind = 'mini' as is_mini from last where kind <> 'undo'
  )
  select count(*) from (
    (select habit_id, day, is_mini from projected
     except select habit_id, log_date, is_mini from public.habit_logs)
    union all
    (select habit_id, log_date, is_mini from public.habit_logs
     except select habit_id, day, is_mini from projected)
  ) d;
$$;
revoke execute on function public.checkin_projection_mismatches() from public, anon, authenticated;
