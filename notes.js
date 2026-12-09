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
    meta.textContent = `${who} · ${formatTime(note.created_at)}`;

    const body = document.createElement("p");
    body.className = "note-body";
    // textContent shows the note as plain text, so typing code into a
    // note can never make the app run it
    body.textContent = note.body;

    item.append(meta, body);
    list.append(item);
  }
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
