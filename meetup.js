// =====================================================================
//  MEETUP: loads the next meetup date from the database, and runs the
//  "Set next meetup" form. Each saved date is a new row; the app always
//  counts down to the newest one.
// =====================================================================

const REMEMBER_KEY = "kawasama-meetup"; // name for this phone's saved copy
let currentMeetup = null;                // { startsAt, timeZone }

// Fill the "Where" list from the places in config.js
for (const place of CONFIG.places) {
  document.getElementById("meetup-place").add(new Option(place.name, place.timeZone));
}

// ---------- Load the newest meetup and start the countdown ----------
async function loadMeetup() {
  // Show the date this phone remembers straight away, while we check online
  const remembered = readRemembered();
  if (remembered && !currentMeetup) showMeetup(remembered);

  const { data, error } = await db
    .from("meetups")
    .select("starts_at, time_zone")
    .order("id", { ascending: false }) // newest first
    .limit(1);

  if (error || data.length === 0) {
    // Offline or Supabase asleep: keep showing the remembered date, if any
    if (!currentMeetup) setText("meetup-status", "Couldn't load the date. Check your connection.");
    return;
  }

  const meetup = { startsAt: data[0].starts_at, timeZone: data[0].time_zone };
  remember(meetup);
  setText("meetup-status", "");
  showMeetup(meetup);
}

function showMeetup(meetup) {
  currentMeetup = meetup;
  startCountdown(Date.parse(meetup.startsAt));
}

// ---------- This phone's saved copy of the date ----------
// Lets the countdown work even when the database can't be reached.
// (Some private browsing modes block saving, so every step is wrapped
// in try/catch: if saving fails, the app simply carries on without it.)
function remember(meetup) {
  try { localStorage.setItem(REMEMBER_KEY, JSON.stringify(meetup)); } catch {}
}
function readRemembered() {
  try { return JSON.parse(localStorage.getItem(REMEMBER_KEY)); } catch { return null; }
}
function forgetMeetup() { // used when signing out, so the date stays private
  try { localStorage.removeItem(REMEMBER_KEY); } catch {}
  currentMeetup = null;
}

// ---------- The "Set next meetup" form ----------
document.getElementById("meetup-toggle").addEventListener("click", () => {
  fillFormWithCurrentMeetup();
  document.getElementById("meetup-form").classList.remove("hidden");
  document.getElementById("meetup-toggle").classList.add("hidden");
});

document.getElementById("meetup-cancel").addEventListener("click", closeForm);

function closeForm() {
  document.getElementById("meetup-form").classList.add("hidden");
  document.getElementById("meetup-toggle").classList.remove("hidden");
  setText("meetup-form-status", "");
}

// Start the form on the current meetup, shown as the clock reads THERE
function fillFormWithCurrentMeetup() {
  if (!currentMeetup) return;
  const zone = currentMeetup.timeZone;
  const p = wallClock(Date.parse(currentMeetup.startsAt), zone);
  document.getElementById("meetup-date").value = `${p.year}-${twoDigits(p.month)}-${twoDigits(p.day)}`;
  document.getElementById("meetup-time").value = `${twoDigits(p.hour)}:${twoDigits(p.minute)}`;

  // If the saved place isn't in the list (e.g. removed from config.js), add it
  const select = document.getElementById("meetup-place");
  if (![...select.options].some((o) => o.value === zone)) select.add(new Option(zone, zone));
  select.value = zone;
}

document.getElementById("meetup-form").addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser reloading the page

  // The date box gives "2027-03-14" and the time box "18:30"
  const [year, month, day] = document.getElementById("meetup-date").value.split("-").map(Number);
  const [hour, minute] = document.getElementById("meetup-time").value.split(":").map(Number);
  const timeZone = document.getElementById("meetup-place").value;
  const moment = zonedTimeToMoment(year, month, day, hour, minute, timeZone);

  if (moment <= Date.now()) {
    setText("meetup-form-status", "That time has already passed. Pick a future date.");
    return;
  }

  const saveButton = document.getElementById("meetup-save");
  saveButton.disabled = true; // stop double-saving
  setText("meetup-form-status", "Saving…");
  const { error } = await db.from("meetups").insert({
    starts_at: new Date(moment).toISOString(), // the exact moment, in world time
    time_zone: timeZone,
  });
  saveButton.disabled = false;

  if (error) {
    setText("meetup-form-status", "Couldn't save. Check your connection and try again.");
    return;
  }
  closeForm();
  loadMeetup(); // starts the new countdown
});
