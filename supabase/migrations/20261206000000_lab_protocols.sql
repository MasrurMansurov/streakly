-- Streakly Lab, stage 2 phase B: five rolling protocols, repeats, and the decision.
--
-- Rolling protocols: 28 nights in pairs from the night you join, read on the
-- next morning's rating. Keep in sync with ROLLING_PROTOCOLS in src/lib/lab.ts
-- (lab-db.test.ts checks). Once someone joins, a protocol is frozen.
--
-- Repeats: the same protocol can be run again later — the "one experiment at a
-- time" exclusion already keeps seasons apart, so the per-protocol unique goes.
--
-- The decision after the reveal (keep / drop / repeat) is the person's own and
-- the only thing they can change on the row.

insert into public.protocols (slug, outcome, outcome_lag, block_days, mode, season_days) values
  ('screens-off', 'energy', 1, 2, 'rolling', 28),
  ('no-late-caffeine', 'energy', 1, 2, 'rolling', 28),
  ('bed-by-23', 'energy', 1, 2, 'rolling', 28),
  ('evening-walk', 'mood', 1, 2, 'rolling', 28),
  ('three-lines', 'mood', 1, 2, 'rolling', 28);

alter table public.experiments drop constraint experiments_user_id_protocol_key;
create index experiments_user_idx on public.experiments (user_id, season_start desc);

alter table public.experiments
  add column decision text check (decision in ('keep', 'drop', 'repeat')),
  add column decided_at timestamptz,
  add constraint experiments_decision_shape check ((decision is null) = (decided_at is null));

-- decide only on your own experiment, and only once its season is over
create policy "experiments: decide" on public.experiments for update to authenticated
  using (user_id = (select auth.uid()) and current_date > season_end)
  with check (user_id = (select auth.uid()));
grant update (decision, decided_at) on public.experiments to authenticated;

-- growth events (keep in sync with EVENTS in src/app/actions/analytics.ts — a test checks)
alter table public.events drop constraint events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'share_opened', 'share_done', 'invite_link_copied', 'invite_opened', 'invite_accepted',
  'wrapped_viewed', 'wrapped_shared', 'demo_started', 'demo_converted',
  'open_challenge_joined', 'fresh_start_shown', 'fresh_start_acted',
  'experiment_joined', 'experiment_revealed', 'experiment_decided'));
