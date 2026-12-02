-- Streakly Lab, the January pilot: personal randomized experiments.
-- The analysis is pre-registered in src/lib/lab.ts; this is the storage.
--
--  protocols        — what an experiment is (outcome, lag, blocks, dates). Made by migrations.
--  experiments      — someone taking part. The seed that lays out their A/B nights
--                     is made HERE (a column default nobody can write), so nobody
--                     can pick a favourable layout and pooled results stay clean.
--  experiment_nights — the optional "did it happen?" per night. Shown next to the
--                     result, never used to filter it.
-- Everything is owner-only. Guests (temporary, deleted after 7 days) can't join.
-- Additive: nothing existing changes.

create table public.protocols (
  slug         text primary key check (slug ~ '^[a-z0-9-]{3,40}$'),
  outcome      text not null check (outcome in ('energy', 'mood')),
  outcome_lag  smallint not null check (outcome_lag in (0, 1)),
  block_days   smallint not null check (block_days between 1 and 7),
  season_start date not null,
  season_end   date not null,
  join_until   date not null,
  check (season_end > season_start and join_until between season_start - 60 and season_end)
);
alter table public.protocols enable row level security;
create policy "protocols: anyone reads" on public.protocols for select to anon, authenticated using (true);
-- new tables get broad default grants in Supabase: start from nothing, then grant what's needed
revoke all on public.protocols from anon, authenticated;
grant select on public.protocols to anon, authenticated;

create table public.experiments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  protocol   text not null references public.protocols (slug),
  seed       text not null default replace(gen_random_uuid()::text, '-', ''),
  joined_on  date not null,
  created_at timestamptz not null default now(),
  unique (user_id, protocol)
);
create index experiments_protocol_idx on public.experiments (protocol);
alter table public.experiments enable row level security;

create policy "experiments: read own" on public.experiments for select to authenticated
  using (user_id = (select auth.uid()));
-- join yourself, on (about) today, while the protocol still takes people
create policy "experiments: join" on public.experiments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and joined_on between current_date - 1 and current_date + 1
    and exists (select 1 from public.protocols p where p.slug = protocol and joined_on <= p.join_until)
  );
create policy "experiments: leave" on public.experiments for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "guests: no experiments" on public.experiments as restrictive for insert to authenticated
  with check (not public.is_guest());
-- only these columns can be written: the seed and the id always come from the defaults
revoke all on public.experiments from anon, authenticated;
grant select, delete on public.experiments to authenticated;
grant insert (protocol, joined_on) on public.experiments to authenticated;

create table public.experiment_nights (
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  night         date not null,
  followed      boolean not null,
  updated_at    timestamptz not null default now(),
  primary key (experiment_id, night)
);
alter table public.experiment_nights enable row level security;

-- a night of my own experiment, inside the season, not in the future
create function public.owns_experiment_night(p_experiment uuid, p_night date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.experiments e join public.protocols p on p.slug = e.protocol
    where e.id = p_experiment and e.user_id = (select auth.uid())
      and p_night between greatest(p.season_start, e.joined_on) and least(p.season_end, current_date + 1)
  );
$$;
revoke execute on function public.owns_experiment_night(uuid, date) from public, anon;
grant execute on function public.owns_experiment_night(uuid, date) to authenticated;

create policy "experiment_nights: read own" on public.experiment_nights for select to authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = (select auth.uid())));
create policy "experiment_nights: write own" on public.experiment_nights for insert to authenticated
  with check (public.owns_experiment_night(experiment_id, night));
create policy "experiment_nights: change own" on public.experiment_nights for update to authenticated
  using (public.owns_experiment_night(experiment_id, night))
  with check (public.owns_experiment_night(experiment_id, night));
create policy "experiment_nights: clear own" on public.experiment_nights for delete to authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.user_id = (select auth.uid())));
revoke all on public.experiment_nights from anon, authenticated;
grant select, insert, delete on public.experiment_nights to authenticated;
grant update (followed, updated_at) on public.experiment_nights to authenticated;

-- how many people take part (a number only — the page shows it signed out too)
create function public.protocol_members(p_slug text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.experiments where protocol = p_slug;
$$;
revoke execute on function public.protocol_members(text) from public;
grant execute on function public.protocol_members(text) to anon, authenticated;

-- the same hygiene for surprise rewards (RLS already refused client writes; now the grants do too)
revoke insert, update, delete, truncate, references, trigger on public.profile_rewards from anon, authenticated;
revoke all on public.profile_rewards from anon;

-- the January pilot; keep in sync with PHONE_NIGHT in src/lib/lab.ts (a test checks)
insert into public.protocols (slug, outcome, outcome_lag, block_days, season_start, season_end, join_until)
values ('phone-night', 'energy', 1, 2, '2027-01-01', '2027-01-31', '2027-01-10');

-- growth events (keep in sync with EVENTS in src/app/actions/analytics.ts — a test checks)
alter table public.events drop constraint events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'share_opened', 'share_done', 'invite_link_copied', 'invite_opened', 'invite_accepted',
  'wrapped_viewed', 'wrapped_shared', 'demo_started', 'demo_converted',
  'open_challenge_joined', 'fresh_start_shown', 'fresh_start_acted',
  'experiment_joined', 'experiment_revealed'));
