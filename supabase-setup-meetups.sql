-- =====================================================================
--  ONE-TIME SETUP for meetup dates (run after supabase-setup.sql).
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- One row per meetup. The app counts down to the NEWEST row.
-- Old rows are kept, so this is also a history of your meetups.
create table public.meetups (
  id          bigint generated always as identity primary key,  -- a number for each meetup (newest = biggest)
  created_at  timestamptz not null default now(),               -- when the date was set
  created_by  uuid not null default auth.uid()                  -- who set it (filled in automatically)
              references auth.users (id),
  starts_at   timestamptz not null,                             -- the exact moment you meet
  time_zone   text not null                                     -- where, e.g. 'Europe/Paris'
);

-- Lock the table: nobody can do anything unless a rule below allows it
alter table public.meetups enable row level security;

-- Rule 1: signed-in accounts can see meetup dates
create policy "Signed-in accounts can read meetups"
  on public.meetups for select
  to authenticated
  using (true);

-- Rule 2: signed-in accounts can add a meetup date, but only as themselves.
-- (There's no rule for editing or deleting, so nobody can do either.)
create policy "Signed-in accounts can add meetups as themselves"
  on public.meetups for insert
  to authenticated
  with check (created_by = auth.uid());

grant select, insert on public.meetups to authenticated;

-- The first meetup: December 19, 2026 at 12:30 PM, Paris time
-- (set by Samo's account)
insert into public.meetups (created_by, starts_at, time_zone)
values (
  '5f1511fa-3207-499b-aa90-26df4f851238',
  timezone('Europe/Paris', timestamp '2026-12-19 12:30:00'),
  'Europe/Paris'
);
