-- =====================================================================
--  ONE-TIME SETUP: daily photos (one photo per person per day).
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- ---------- 1. The private photo storage area (a "bucket") ----------
-- public = false: photos can only be seen by signed-in accounts (rules below).
-- The size and type limits are a safety net: the app shrinks photos to
-- about 300 KB JPEGs before uploading, so 2 MB is plenty.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('daily-photos', 'daily-photos', false, 2097152, array['image/jpeg']);

-- Signed-in accounts can see the photos in this bucket
create policy "Signed-in accounts can view daily photos"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'daily-photos');

-- Each of you can only add or remove files in YOUR OWN folder
-- (the app saves each photo in a folder named after your account ID)
create policy "Accounts can add photos to their own folder"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'daily-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Accounts can remove photos from their own folder"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'daily-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 2. The list of who took which photo on which day ----------
create table public.daily_photos (
  user_id     uuid not null default auth.uid()          -- who took it
              references auth.users (id) on delete cascade,
  day         date not null,                             -- the day, on the taker's own calendar
  time_zone   text not null,                             -- where the taker was, e.g. "America/New_York"
  path        text not null,                             -- where the file is in the bucket
  created_at  timestamptz not null default now(),        -- when it was saved
  primary key (user_id, day)                             -- ONE photo per person per day
);

alter table public.daily_photos enable row level security;

-- Signed-in accounts can see both of your photo lists
create policy "Signed-in accounts can read daily photos"
  on public.daily_photos for select
  to authenticated
  using (true);

-- Adding or replacing a photo: only your own, only in your own folder, and
-- ONLY FOR TODAY. "Today" is checked by the database using the time zone the
-- phone sends, so a photo can't be added to a day that's already over.
create policy "Accounts can add today's photo"
  on public.daily_photos for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and path like auth.uid()::text || '/%'
    and day = (now() at time zone time_zone)::date
  );

create policy "Accounts can replace today's photo"
  on public.daily_photos for update
  to authenticated
  using (user_id = auth.uid() and day = (now() at time zone time_zone)::date)
  with check (
    user_id = auth.uid()
    and path like auth.uid()::text || '/%'
    and day = (now() at time zone time_zone)::date
  );

grant select, insert, update on public.daily_photos to authenticated;

-- Live updates: when one of you adds a photo, it appears on the other phone
alter publication supabase_realtime add table public.daily_photos;
