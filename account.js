// =====================================================================
//  ACCOUNT: connects to Supabase and handles signing in and out.
//  Everything (countdown, meetup, notes) is only shown when signed in.
//  This file is loaded LAST because it starts everything else.
// =====================================================================

// The connection to your Supabase project, shared by meetup.js and notes.js.
// It also remembers who's signed in, so you only sign in once per phone.
const db = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);

let signedIn = null;      // not known yet
let currentUserId = null; // the signed-in account's ID (notes.js uses it to spot your own notes)

// Show the sign-in box, or the app, and load data when signed in
function setSignedIn(isSignedIn) {
  if (isSignedIn === signedIn) return; // nothing changed
  signedIn = isSignedIn;

  document.getElementById("signin").classList.toggle("hidden", isSignedIn);
  document.getElementById("app").classList.toggle("hidden", !isSignedIn);

  if (isSignedIn) {
    loadMeetup();
    loadNotes();
  } else {
    forgetMeetup(); // remove this phone's saved copy of the date
  }
}

// Supabase tells us when the app opens, and whenever you sign in or out.
// (setTimeout waits a moment first: Supabase asks apps not to load data
// from inside this notification itself.)
db.auth.onAuthStateChange((event, session) => {
  setTimeout(() => {
    currentUserId = session ? session.user.id : null;
    setSignedIn(Boolean(session));
  }, 0);
});

// ---------- Sign in with email and password ----------
// The app can only sign in to accounts that already exist. New accounts
// can only be made in Supabase (and sign-ups are turned off there).
document.getElementById("signin-form").addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser reloading the page
  const button = document.getElementById("signin-button");
  button.disabled = true;
  setText("signin-status", "Signing in…");

  const { error } = await db.auth.signInWithPassword({
    email: document.getElementById("email").value.trim(),
    password: document.getElementById("password").value,
  });

  button.disabled = false;
  if (error) {
    setText("signin-status", "That email and password didn't work. Check them and try again.");
    return;
  }
  document.getElementById("password").value = "";
  setText("signin-status", "");
  // onAuthStateChange (above) now shows the app
});

// ---------- Sign out ----------
document.getElementById("sign-out").addEventListener("click", () => db.auth.signOut());

// ---------- Refresh whenever you come back to the app ----------
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && signedIn) {
    loadMeetup();
    loadNotes();
  }
});

// Small helper used by all the files: put a message in a status line
function setText(id, text) {
  document.getElementById(id).textContent = text;
}
