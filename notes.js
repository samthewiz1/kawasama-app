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

  let emailForCode = ""; // remembered between "send code" and "sign in"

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

  // ---------- Sign in, step 1: email a code ----------
  $("email-form").addEventListener("submit", async (event) => {
    event.preventDefault(); // stop the browser reloading the page
    emailForCode = $("email").value.trim();
    setStatus("signin-status", "Sending…");

    const { error } = await db.auth.signInWithOtp({
      email: emailForCode,
      options: { shouldCreateUser: false }, // never create new accounts from the app
    });

    if (error) {
      setStatus("signin-status", "Couldn't send a code. Check the email address, or wait a minute and try again.");
      return;
    }
    $("email-form").classList.add("hidden");
    $("code-form").classList.remove("hidden");
    setStatus("signin-status", "Check your email for a code.");
    $("code").focus();
  });

  // ---------- Sign in, step 2: type the code ----------
  $("code-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("signin-status", "Checking…");

    const { error } = await db.auth.verifyOtp({
      email: emailForCode,
      token: $("code").value.trim(),
      type: "email",
    });

    if (error) {
      setStatus("signin-status", "That code didn't work. Check it, or request a new one.");
      return;
    }
    setStatus("signin-status", "");
    // onAuthStateChange (above) now switches to the notes view
  });

  // "Use a different email": go back to step 1
  $("restart-signin").addEventListener("click", () => {
    $("code-form").classList.add("hidden");
    $("email-form").classList.remove("hidden");
    setStatus("signin-status", "");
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
