-- =====================================================================
--  ONE-TIME SETUP: rounded locations, for the distance between you.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- ONE row per person, replaced each time (no history of where you've been).
-- The app rounds locations to about 10 km BEFORE saving them here.
create table public.locations (
  user_id     uuid primary key default auth.uid()                 -- whose location (one row each)
              references auth.users (id) on delete cascade,
  lat         double precision not null check (lat between -90 and 90),    -- rounded latitude
  lng         double precision not null check (lng between -180 and 180),  -- rounded longitude
  updated_at  timestamptz not null default now()                  -- when it was last shared
);

-- Lock the table: nobody can do anything unless a rule below allows it
alter table public.locations enable row level security;

-- Rule 1: signed-in accounts can see both locations (to work out the distance)
create policy "Signed-in accounts can read locations"
  on public.locations for select
  to authenticated
  using (true);

-- Rules 2-4: each of you can only add, change or delete YOUR OWN location
create policy "Accounts can add their own location"
  on public.locations for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Accounts can update their own location"
  on public.locations for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Accounts can delete their own location"
  on public.locations for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.locations to authenticated;

-- Live updates: the other phone sees a new distance right away
alter publication supabase_realtime add table public.locations;
