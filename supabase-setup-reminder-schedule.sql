-- =====================================================================
--  ONE-TIME SETUP: daily reminders, step 2: the hourly schedule.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
--
--  Every hour, on the hour, Supabase calls the daily-reminder program.
--  The program decides who (if anyone) to remind: only people for whom
--  it's 5 PM right now and who haven't taken today's photo.
--  (Running hourly is what lets 5 PM work in every time zone.)
-- =====================================================================

-- Two tools Supabase includes, switched on:
--   pg_cron: runs things on a schedule
--   pg_net:  lets the database call a web address (the program)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- '0 * * * *' means "at minute 0 of every hour, every day"
select cron.schedule(
  'daily-photo-reminder',
  '0 * * * *',
  $$
  select net.http_post(
    url     := 'https://erxojguutrmqpsnsbgdt.supabase.co/functions/v1/daily-reminder',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body    := '{"mode": "reminder"}'::jsonb
  );
  $$
);

-- To stop the reminders one day, run:
--   select cron.unschedule('daily-photo-reminder');
