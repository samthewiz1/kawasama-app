// =====================================================================
//  COUNTDOWN: the ticking numbers and the "Kawasama time!" message.
//  It doesn't decide WHICH date to count down to: meetup.js tells it,
//  by calling startCountdown().
// =====================================================================

let targetMoment = null; // the exact moment we're counting down to
let timer = null;        // the once-a-second repeat

// Start (or restart) the countdown to a new moment
function startCountdown(moment) {
  targetMoment = moment;
  document.getElementById("countdown").classList.remove("hidden");
  document.getElementById("message").classList.add("hidden");
  clearInterval(timer);                        // stop any old countdown
  timer = setInterval(updateCountdown, 1000);  // repeat every 1000 ms (1 second)
  updateCountdown();                           // and run right away
}

// Runs once a second: works out the time left and updates the screen
function updateCountdown() {
  const msLeft = targetMoment - Date.now();

  // The moment has arrived (or passed): show the message instead of numbers.
  // It stays until someone sets the next meetup.
  if (msLeft <= 0) {
    document.getElementById("countdown").classList.add("hidden");
    document.getElementById("message").classList.remove("hidden");
    clearInterval(timer); // stop ticking
    return;
  }

  const totalSeconds = Math.floor(msLeft / 1000);
  const days    = Math.floor(totalSeconds / 86400);       // 86400 seconds in a day
  const hours   = Math.floor(totalSeconds / 3600) % 24;   // what's left after whole days
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;

  document.getElementById("days").textContent    = days;
  document.getElementById("hours").textContent   = twoDigits(hours);
  document.getElementById("minutes").textContent = twoDigits(minutes);
  document.getElementById("seconds").textContent = twoDigits(seconds);
}

// Adds a leading zero: 5 becomes "05"
function twoDigits(n) {
  return String(n).padStart(2, "0");
}

// ---------------------------------------------------------------------
//  TIME ZONE HELPERS (also used by meetup.js)
// ---------------------------------------------------------------------

// Turns "12:30 on Dec 19 in Paris" into one exact moment in time,
// so it means the same instant on every phone, in any time zone.
// (It also handles summer time automatically.)
function zonedTimeToMoment(year, month, day, hour, minute, timeZone) {
  const asIfUTC = Date.UTC(year, month - 1, day, hour, minute);
  let moment = asIfUTC - timeZoneOffset(asIfUTC, timeZone);
  // Check once more, in case summer time starts or ends on that day
  moment = asIfUTC - timeZoneOffset(moment, timeZone);
  return moment;
}

// The other direction: what a clock in that time zone shows at a moment
function wallClock(moment, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(moment));
  const p = {};
  for (const part of parts) p[part.type] = Number(part.value);
  return p; // { year, month, day, hour, minute, second }
}

// How far ahead of world time (UTC) the time zone is, at a given moment
function timeZoneOffset(moment, timeZone) {
  const p = wallClock(moment, timeZone);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUTC - Math.floor(moment / 1000) * 1000;
}
