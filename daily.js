// =====================================================================
//  DAILY PHOTOS: one photo each per day.
//  At the top: two photos for one day (today, unless you tapped another
//  day), and taking (or replacing) yours today. Tap a photo to see it big.
//  Below: a calendar to choose which day the top shows.
//  The files go in Supabase's private photo storage ("daily-photos");
//  the daily_photos table remembers who took which photo on which day.
// =====================================================================

const PHOTO_BUCKET = "daily-photos";
const PHOTO_MAX_SIZE = 1600; // longest side in pixels: sharp on a phone, about 300 KB

// ---------- "Today", on this phone's own calendar ----------
// "en-CA" writes dates as 2026-12-14, the format the database uses
function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

function myTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone; // e.g. "America/New_York"
}

// ---------- Which day the photos at the top show ----------
// null means "today" (so it moves on by itself at midnight).
// Tapping a day in the calendar changes it.
let shownDay = null;

// "Saturday, Dec 5, 2026" from "2026-12-05"
function dayLabel(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long", month: "short", day: "numeric", year: "numeric",
  });
}

// ---------- Load and show the two photos for the shown day ----------
async function loadDaily() {
  const today = todayKey();
  const day = shownDay || today;
  const isToday = day === today;

  document.getElementById("daily-title").textContent = isToday ? "Today" : dayLabel(day);
  document.getElementById("back-to-today").classList.toggle("hidden", isToday);
  loadCalendar(); // keep the calendar's dots and highlight up to date too

  const { data, error } = await db
    .from("daily_photos")
    .select("user_id, path")
    .eq("day", day);

  const loadProblem = "Couldn't load these photos. Try again in a moment.";
  if (error) {
    setText("daily-status", loadProblem);
    return;
  }

  // Photo files are private, so ask for temporary links (valid 1 hour)
  const links = {};
  if (data.length) {
    const { data: signed } = await db.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(data.map((row) => row.path), 3600);
    (signed || []).forEach((link, i) => { links[data[i].user_id] = link.signedUrl; });
  }

  // Did things change while loading (another day tapped, or midnight passed)?
  // Then a newer load is on its way; don't show these.
  if ((shownDay || todayKey()) !== day) return;
  if (document.getElementById("daily-status").textContent === loadProblem) setText("daily-status", "");

  // You first, then the other person. Take/Replace only for your own photo, today.
  const otherId = Object.keys(CONFIG.people).find((id) => id !== currentUserId);
  const when = isToday ? "Today" : dayLabel(day);
  showPhotoSquare("daily-mine", currentUserId, links[currentUserId], { canTake: isToday, when, isToday });
  showPhotoSquare("daily-theirs", otherId, links[otherId], { when, isToday });
}

// Fill one photo square: the photo (tap it to see it big), or a button / "No photo".
// canTake: show "Take today's photo" and "Replace" (only for your own, today)
function showPhotoSquare(elementId, userId, url, { canTake = false, when, isToday }) {
  const square = document.getElementById(elementId);
  square.innerHTML = ""; // clear it

  const name = document.createElement("p");
  name.className = "photo-name";
  name.textContent = CONFIG.people[userId] || "";

  const frame = document.createElement("div");
  frame.className = "photo-frame";

  if (url) {
    // The photo is a button: tapping it opens the big view
    const open = document.createElement("button");
    open.type = "button";
    open.className = "photo-open";
    open.setAttribute("aria-label", `See ${name.textContent}'s photo bigger`);
    const img = document.createElement("img");
    img.src = url;
    img.alt = `${name.textContent}'s photo, ${when}`;
    open.append(img);
    open.addEventListener("click", () => openViewer(url, `${name.textContent} · ${when}`));
    frame.append(open);
  } else if (canTake) {
    const take = document.createElement("button");
    take.type = "button";
    take.className = "photo-take";
    take.textContent = "Take today's photo";
    take.addEventListener("click", pickPhoto);
    frame.append(take);
  } else {
    const empty = document.createElement("p");
    empty.className = "photo-empty";
    empty.textContent = isToday ? "No photo yet" : "No photo";
    frame.append(empty);
  }

  square.append(name, frame);

  // Once you have a photo, you can swap it for a better one (today only)
  if (url && canTake) {
    const replace = document.createElement("button");
    replace.type = "button";
    replace.className = "link-button";
    replace.textContent = "Replace";
    replace.addEventListener("click", pickPhoto);
    square.append(replace);
  }
}

// "Back to today", under the photos when you're looking at another day
document.getElementById("back-to-today").addEventListener("click", () => showDay(todayKey()));

// ---------- The big view: one photo filling the screen ----------
function openViewer(url, caption) {
  document.getElementById("viewer-photo").src = url;
  document.getElementById("viewer-caption").textContent = caption;
  document.getElementById("photo-viewer").classList.remove("hidden");
  document.body.classList.add("viewer-open"); // stop the page scrolling behind it
}

function closeViewer() {
  document.getElementById("photo-viewer").classList.add("hidden");
  document.body.classList.remove("viewer-open");
}

// Tap anywhere (including the ✕) to close. Escape works on a computer.
document.getElementById("photo-viewer").addEventListener("click", closeViewer);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeViewer();
});

// ---------- Taking a photo ----------
// A hidden "choose a file" box. On iPhone, tapping it offers
// Take Photo / Photo Library / Choose File.
function pickPhoto() {
  document.getElementById("daily-input").click();
}

document.getElementById("daily-input").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  event.target.value = ""; // so picking the same photo again still counts as a change
  if (!file) return;

  setText("daily-status", "Saving your photo…");
  try {
    const smaller = await shrinkPhoto(file);
    await savePhoto(smaller);
    setText("daily-status", "");
  } catch (problem) {
    setText("daily-status", problem.message || "Couldn't save that photo. Try again.");
  }
  loadDaily();
});

// Re-draw the photo at a smaller size. This makes it about 10x smaller,
// AND throws away hidden details stored inside photos, like the exact
// GPS spot where it was taken.
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // wait until the phone has read the photo
    const scale = Math.min(1, PHOTO_MAX_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    if (!blob) throw new Error("Couldn't read that photo. Try a different one.");
    return blob;
  } catch (problem) {
    throw new Error(problem.message.startsWith("Couldn't") ? problem.message : "Couldn't read that photo. Try a different one.");
  } finally {
    URL.revokeObjectURL(url); // free the phone's memory
  }
}

// Upload the file, then record it as today's photo.
// Each upload gets a new file name, so a replaced photo never shows the old one.
async function savePhoto(blob) {
  const day = todayKey();
  const path = `${currentUserId}/${day}-${Date.now()}.jpg`;

  // Is there already a photo for today? (Remember it, to tidy up after replacing)
  const { data: before } = await db
    .from("daily_photos")
    .select("path")
    .eq("user_id", currentUserId)
    .eq("day", day);
  const oldPath = before && before[0] ? before[0].path : null;

  const upload = await db.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (upload.error) throw new Error("Couldn't upload that photo. Check your connection and try again.");

  const { error } = await db
    .from("daily_photos")
    .upsert({ user_id: currentUserId, day, time_zone: myTimeZone(), path }, { onConflict: "user_id,day" });

  if (error) {
    await db.storage.from(PHOTO_BUCKET).remove([path]); // don't leave an unused file behind
    throw new Error("Couldn't save that photo. If it just turned midnight, try again for the new day.");
  }

  // Replaced? Delete the old file so it doesn't use up storage
  if (oldPath) await db.storage.from(PHOTO_BUCKET).remove([oldPath]);
}

// =====================================================================
//  THE CALENDAR: one month at a time. Dots show which days have photos
//  (one dot per photo). Tap a day to show its photos at the top.
// =====================================================================

const thisMonth = new Date();
let shownYear = thisMonth.getFullYear();
let shownMonth = thisMonth.getMonth(); // 0 = January ... 11 = December

// "2026-12-05" from year 2026, month 11 (December), day 5
function dayKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Ask the database which days this month have photos. This is a tiny
// list of dates; no photos are downloaded until you tap a day.
async function loadCalendar() {
  const year = shownYear, month = shownMonth;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const { data, error } = await db
    .from("daily_photos")
    .select("user_id, day")
    .gte("day", dayKey(year, month, 1))
    .lte("day", dayKey(year, month, daysInMonth));

  if (year !== shownYear || month !== shownMonth) return; // you switched months while it loaded
  if (error) {
    setText("calendar-status", "Couldn't load the calendar. Try again in a moment.");
    return;
  }
  setText("calendar-status", "");

  // Count the photos on each day: { "2026-12-15": 2, ... }
  const photoCount = {};
  for (const row of data) photoCount[row.day] = (photoCount[row.day] || 0) + 1;
  drawCalendar(year, month, daysInMonth, photoCount);
}

function drawCalendar(year, month, daysInMonth, photoCount) {
  document.getElementById("calendar-month").textContent =
    new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Don't let the › arrow go past the current month (the future has no photos)
  const now = new Date();
  document.getElementById("calendar-next").disabled =
    year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth());

  const grid = document.getElementById("calendar-days");
  grid.innerHTML = "";

  // Empty spaces before the 1st, so it lands under the right weekday (Sunday first)
  for (let i = 0; i < new Date(year, month, 1).getDay(); i++) {
    grid.append(document.createElement("span"));
  }

  const today = todayKey();
  for (let day = 1; day <= daysInMonth; day++) {
    const key = dayKey(year, month, day);
    const count = photoCount[key] || 0;

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    if (count === 0) cell.classList.add("no-photos");
    if (key === today) cell.classList.add("today");
    if (key === (shownDay || today)) cell.classList.add("chosen"); // the day shown at the top
    cell.setAttribute("aria-label", `${key}: ${count} photo${count === 1 ? "" : "s"}`);

    const number = document.createElement("span");
    number.textContent = day;
    const dots = document.createElement("span");
    dots.className = "calendar-dots";
    dots.textContent = "•".repeat(count); // one dot per photo
    cell.append(number, dots);

    cell.addEventListener("click", () => showDay(key));
    grid.append(cell);
  }
}

// The ‹ and › arrows
function changeMonth(step) {
  shownMonth += step;
  if (shownMonth < 0) { shownMonth = 11; shownYear--; }
  if (shownMonth > 11) { shownMonth = 0; shownYear++; }
  loadCalendar();
}
document.getElementById("calendar-prev").addEventListener("click", () => changeMonth(-1));
document.getElementById("calendar-next").addEventListener("click", () => changeMonth(1));

// ---------- Tapping a day: show its photos at the top ----------
function showDay(key) {
  shownDay = key === todayKey() ? null : key; // tapping today goes back to "today"
  loadDaily();
  window.scrollTo({ top: 0, behavior: "smooth" }); // scroll up to the photos
}
