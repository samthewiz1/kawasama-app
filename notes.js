// =====================================================================
//  NOTES: signing in, loading notes and sending new ones.
//  The notes are stored in Supabase (an online database). Supabase's
//  rules make sure only your two accounts can read or write them.
// =====================================================================

(function startNotes() {
  // Not set up yet (no Supabase details in config.js): keep notes hidden
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) return;

  // Connect to your Supabase project. It also remembers who's signed in,
  // so you only sign in once per phone.
  const db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);

  // Shortcut for finding things on the page by their id
  const $ = (id) => document.getElementById(id);

  $("notes").classList.remove("hidden");

  // ---------- Which view to show: sign-in, or the notes themselves ----------
  function showSignedIn(isSignedIn) {
    $("signin").classList.toggle("hidden", isSignedIn);
    $("notes-area").classList.toggle("hidden", !isSignedIn);
    if (isSignedIn) loadNotes();
  }

  // Check once when the app opens, then whenever you sign in or out
  db.auth.getSession().then(({ data }) => showSignedIn(Boolean(data.session)));
  db.auth.onAuthStateChange((event, session) => showSignedIn(Boolean(session)));

  // ---------- Sign in with email and password ----------
  // The app can only sign in to accounts that already exist. New accounts
  // can only be made in Supabase (and sign-ups are turned off there).
  $("signin-form").addEventListener("submit", async (event) => {
    event.preventDefault(); // stop the browser reloading the page
    $("signin-button").disabled = true;
    setStatus("signin-status", "Signing in…");

    const { error } = await db.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value,
    });

    $("signin-button").disabled = false;
    if (error) {
      setStatus("signin-status", "That email and password didn't work. Check them and try again.");
      return;
    }
    $("password").value = "";
    setStatus("signin-status", "");
    // onAuthStateChange (above) now switches to the notes view
  });

  // ---------- Load and show notes ----------
  async function loadNotes() {
    const { data, error } = await db
      .from("notes")
      .select("id, created_at, author_id, body")
      .order("created_at", { ascending: false }) // newest first
      .limit(100);

    if (error) {
      setStatus("notes-status", "Couldn't load notes. Try again in a moment.");
      return;
    }
    setStatus("notes-status", data.length ? "" : "No notes yet. Leave the first one!");

    const list = $("notes-list");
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
  $("note-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = $("note-text").value.trim();
    if (!text) return;

    $("send-note").disabled = true; // stop double-sending
    const { error } = await db.from("notes").insert({ body: text });
    $("send-note").disabled = false;

    if (error) {
      setStatus("notes-status", "Couldn't send. Check your connection and try again.");
      return;
    }
    $("note-text").value = "";
    loadNotes();
  });

  // ---------- Sign out ----------
  $("sign-out").addEventListener("click", () => db.auth.signOut());

  // Refresh notes whenever you come back to the app
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !$("notes-area").classList.contains("hidden")) {
      loadNotes();
    }
  });

  function setStatus(id, text) {
    $(id).textContent = text;
  }
})();
