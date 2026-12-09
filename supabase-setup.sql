-- =====================================================================
--  ONE-TIME SETUP for the notes database.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
--  (Kept in the project as a record of how the database was set up.)
-- =====================================================================

-- The notes table: like a spreadsheet with one row per note
create table public.notes (
  id          bigint generated always as identity primary key,  -- a number for each note
  created_at  timestamptz not null default now(),               -- when it was sent
  author_id   uuid not null default auth.uid()                  -- who sent it (filled in automatically)
              references auth.users (id),
  body        text not null
              check (char_length(body) between 1 and 1000)      -- the note itself, max 1000 characters
);

-- Lock the table: nobody can do anything unless a rule below allows it
alter table public.notes enable row level security;

-- Rule 1: signed-in accounts can read notes.
-- (Sign-ups are turned off, so the only accounts are yours and Karla's.)
create policy "Signed-in accounts can read notes"
  on public.notes for select
  to authenticated
  using (true);

-- Rule 2: signed-in accounts can add notes, but only as themselves
create policy "Signed-in accounts can add notes as themselves"
  on public.notes for insert
  to authenticated
  with check (author_id = auth.uid());

-- Let signed-in accounts use the table through the app (not signed-out visitors)
grant select, insert on public.notes to authenticated;
