// =====================================================================
//  COUNTDOWN: works out the time left and updates the four boxes.
//  The date and time it counts down to are set in config.js.
// =====================================================================

// Turns "12:30 on Dec 19 in Paris" into one exact moment in time,
// so it means the same instant on every phone, in any time zone.
// (It also handles summer time automatically.)
function getTargetMoment() {
  const t = CONFIG.target;
  const asIfUTC = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute);
  let moment = asIfUTC - timeZoneOffset(asIfUTC);
  // Check once more, in case summer time starts or ends on that day
  moment = asIfUTC - timeZoneOffset(moment);
  return moment;
}

// How far ahead of world time (UTC) the time zone is, at a given moment
function timeZoneOffset(moment) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CONFIG.timeZone, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(moment));
  const p = {};
  for (const part of parts) p[part.type] = Number(part.value);
  const wallClock = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallClock - Math.floor(moment / 1000) * 1000;
}

const targetMoment = getTargetMoment();

// Adds a leading zero: 5 becomes "05"
function twoDigits(n) {
  return String(n).padStart(2, "0");
}

// Runs once a second: works out the time left and updates the screen
function updateCountdown() {
  const msLeft = targetMoment - Date.now();

  // The moment has arrived (or passed): show the message instead of numbers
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

const timer = setInterval(updateCountdown, 1000); // repeat every 1000 ms (1 second)
updateCountdown(); // and run right away, so there's no 1-second blank start
