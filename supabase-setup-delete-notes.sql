-- =====================================================================
--  ONE-TIME SETUP: let each of you delete your OWN notes.
--  Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- =====================================================================

-- Rule 3: a signed-in account can delete a note only if it wrote it.
-- The database checks this on every delete, whatever the app's code says.
create policy "Signed-in accounts can delete their own notes"
  on public.notes for delete
  to authenticated
  using (author_id = auth.uid());

-- Let signed-in accounts use deleting through the app
grant delete on public.notes to authenticated;
