-- =====================================================================
--  ONE-TIME SETUP: daily photo reminders (step 1: notification addresses).
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- Each phone that turns on reminders gets a "notification address" from
-- Apple. We keep it here, with that phone's time zone, so the sending
-- program knows where to send and when it's 5 PM there.
create table public.push_subscriptions (
  endpoint            text primary key,                     -- the phone's notification address
  user_id             uuid not null default auth.uid()       -- whose phone it is
                      references auth.users (id) on delete cascade,
  p256dh              text not null,                        -- two codes the phone gives us,
  auth                text not null,                        -- used to lock each notification for it
  time_zone           text not null,                        -- e.g. "America/New_York" (updated whenever you open the app)
  last_reminded_day   date,                                 -- so nobody gets more than one reminder a day
  created_at          timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Each of you can only see, add, change or remove YOUR OWN phones.
-- (The sending program at Supabase has its own full access and doesn't need these.)
create policy "Accounts can read their own phones"
  on public.push_subscriptions for select
  to authenticated
  using (user_id = auth.uid());

create policy "Accounts can add their own phones"
  on public.push_subscriptions for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Accounts can update their own phones"
  on public.push_subscriptions for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Accounts can remove their own phones"
  on public.push_subscriptions for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;
