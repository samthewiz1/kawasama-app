// =====================================================================
//  PAST TRIPS: a list of meetups that actually happened.
//  Every date ever saved with "Set next meetup" is kept in the database.
//  This file works out which of those were real trips.
// =====================================================================

// ---------- The rule: which saved dates were real trips? ----------
// A saved date counts as a past trip if:
//   1. its time has passed, AND
//   2. nobody saved a different date before it arrived.
// (If the next date was saved BEFORE this one arrived, plans changed and
// this one never happened.)
function findPastTrips(meetups) {
  // meetups must be in the order they were saved (oldest first)
  const trips = [];
  meetups.forEach((meetup, i) => {
    const arrived = Date.parse(meetup.starts_at);
    const nextSaved = meetups[i + 1];
    const hasPassed = arrived <= Date.now();
    const wasReplacedBeforeArriving = nextSaved && Date.parse(nextSaved.created_at) < arrived;
    if (hasPassed && !wasReplacedBeforeArriving) trips.push(meetup);
  });
  return trips.reverse(); // newest trip first
}

// ---------- Load and show the list ----------
async function loadTrips() {
  setText("trips-status", "Loading…");
  const { data, error } = await db
    .from("meetups")
    .select("id, created_at, starts_at, time_zone")
    .order("id", { ascending: true }); // oldest first, needed by the rule

  if (error) {
    setText("trips-status", "Couldn't load past trips. Try again in a moment.");
    return;
  }

  const trips = findPastTrips(data);
  setText("trips-status", trips.length ? "" : "No past trips yet. Your first one is coming up!");

  const list = document.getElementById("trips-list");
  list.innerHTML = ""; // clear the old list
  for (const trip of trips) {
    const item = document.createElement("li");
    item.className = "trip";
    item.textContent = `${placeName(trip.time_zone)} · ${tripDate(trip)}`;
    list.append(item);
  }
}

// "Paris" from "Europe/Paris", using the places list in config.js.
// If the place isn't in the list any more, make a readable name from the
// time zone itself: "America/Mexico_City" becomes "Mexico City".
function placeName(timeZone) {
  const place = CONFIG.places.find((p) => p.timeZone === timeZone);
  return place ? place.name : timeZone.split("/").pop().replace(/_/g, " ");
}

// The date as the calendar read WHERE YOU MET, so both phones show the
// same day even when it's already tomorrow in the other time zone
function tripDate(trip) {
  return new Date(trip.starts_at).toLocaleDateString("en-US", {
    timeZone: trip.time_zone, month: "short", day: "numeric", year: "numeric",
  });
}

// ---------- The "Past trips" button ----------
document.getElementById("trips-toggle").addEventListener("click", () => {
  const panel = document.getElementById("trips-panel");
  const opening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !opening);
  document.getElementById("trips-toggle").textContent = opening ? "Hide past trips" : "Past trips";
  if (opening) loadTrips(); // fresh list every time you open it
});
