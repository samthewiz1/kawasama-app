-- =====================================================================
--  ONE-TIME SETUP: live updates for notes and the meetup date.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- Tell Supabase to announce changes to these two tables to open apps.
-- Your existing rules still apply: only signed-in accounts hear about
-- new notes and dates.
alter publication supabase_realtime add table public.notes, public.meetups;
