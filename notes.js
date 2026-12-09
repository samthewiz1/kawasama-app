// =====================================================================
//  NOTES: loading notes and sending new ones.
//  The notes are stored in Supabase (the online database). Supabase's
//  rules make sure only your two accounts can read or write them.
// =====================================================================

// ---------- Load and show notes ----------
async function loadNotes() {
  const { data, error } = await db
    .from("notes")
    .select("id, created_at, author_id, body")
    .order("created_at", { ascending: false }) // newest first
    .limit(100);

  if (error) {
    setText("notes-status", "Couldn't load notes. Try again in a moment.");
    return;
  }
  setText("notes-status", data.length ? "" : "No notes yet. Leave the first one!");

  const list = document.getElementById("notes-list");
  list.innerHTML = ""; // clear the old list
  for (const note of data) {
    const item = document.createElement("li");
    item.className = "note";

    const meta = document.createElement("div");
    meta.className = "note-meta";
    const who = CONFIG.people[note.author_id] || "Someone";
    const whoAndWhen = document.createElement("span");
    whoAndWhen.textContent = `${who} · ${formatTime(note.created_at)}`;
    meta.append(whoAndWhen);

    // Your own notes get a Delete button. (This only hides the button on
    // other notes; the database rule is what actually prevents deleting them.)
    if (note.author_id === currentUserId) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "note-delete";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => deleteNote(note.id));
      meta.append(deleteButton);
    }

    const body = document.createElement("p");
    body.className = "note-body";
    // textContent shows the note as plain text, so typing code into a
    // note can never make the app run it
    body.textContent = note.body;

    item.append(meta, body);
    list.append(item);
  }
}

// ---------- Delete one of your notes ----------
async function deleteNote(noteId) {
  // The phone's own "Are you sure?" pop-up. Cancel = stop here.
  if (!confirm("Delete this note? This can't be undone.")) return;

  // count: "exact" asks the database how many notes it actually deleted.
  // If its rules said no, it deletes 0 without calling it an error.
  const { error, count } = await db
    .from("notes")
    .delete({ count: "exact" })
    .eq("id", noteId);

  if (error || count === 0) {
    setText("notes-status", "Couldn't delete that note. Try again in a moment.");
    return;
  }
  loadNotes();
}

// Shows the time in each phone's own time zone, e.g. "Dec 8, 3:42 PM"
function formatTime(isoTime) {
  return new Date(isoTime).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

// ---------- Send a new note ----------
document.getElementById("note-form").addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser reloading the page
  const textBox = document.getElementById("note-text");
  const text = textBox.value.trim();
  if (!text) return;

  const sendButton = document.getElementById("send-note");
  sendButton.disabled = true; // stop double-sending
  const { error } = await db.from("notes").insert({ body: text });
  sendButton.disabled = false;

  if (error) {
    setText("notes-status", "Couldn't send. Check your connection and try again.");
    return;
  }
  textBox.value = "";
  loadNotes();
});
