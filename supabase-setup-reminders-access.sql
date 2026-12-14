-- =====================================================================
--  ONE-TIME FIX: let the sending program (daily-reminder) use its tables.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
--
--  The program signs in to the database as "service_role". This project
--  doesn't give any role access to a new table automatically, so the
--  program needs the same kind of "grant" the two of you got earlier.
-- =====================================================================

-- Read the phones' notification addresses, mark "reminded today",
-- and forget addresses that stopped working
grant select, update, delete on public.push_subscriptions to service_role;

-- Only check whether someone has taken today's photo (read-only)
grant select on public.daily_photos to service_role;
