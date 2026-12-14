// =====================================================================
//  DAILY PHOTOS: one photo each per day.
//  Step 1: today's two photos, and taking (or replacing) yours.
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

// ---------- Load and show today's two photos ----------
async function loadDaily() {
  const today = todayKey();
  const { data, error } = await db
    .from("daily_photos")
    .select("user_id, path")
    .eq("day", today);

  const loadProblem = "Couldn't load today's photos. Try again in a moment.";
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

  if (today !== todayKey()) return; // midnight passed while loading: the next refresh will catch it
  if (document.getElementById("daily-status").textContent === loadProblem) setText("daily-status", "");

  // You first, then the other person
  const otherId = Object.keys(CONFIG.people).find((id) => id !== currentUserId);
  showPhotoSquare("daily-mine", currentUserId, links[currentUserId], true);
  showPhotoSquare("daily-theirs", otherId, links[otherId], false);
}

// Fill one of the two squares: the photo, or a button / "No photo yet"
function showPhotoSquare(elementId, userId, url, isMine) {
  const square = document.getElementById(elementId);
  square.innerHTML = ""; // clear it

  const name = document.createElement("p");
  name.className = "photo-name";
  name.textContent = CONFIG.people[userId] || "";

  const frame = document.createElement("div");
  frame.className = "photo-frame";

  if (url) {
    const img = document.createElement("img");
    img.src = url;
    img.alt = `${name.textContent}'s photo today`;
    frame.append(img);
  } else if (isMine) {
    const take = document.createElement("button");
    take.type = "button";
    take.className = "photo-take";
    take.textContent = "Take today's photo";
    take.addEventListener("click", pickPhoto);
    frame.append(take);
  } else {
    const empty = document.createElement("p");
    empty.className = "photo-empty";
    empty.textContent = "No photo yet";
    frame.append(empty);
  }

  square.append(name, frame);

  // Once you have a photo, you can swap it for a better one (today only)
  if (url && isMine) {
    const replace = document.createElement("button");
    replace.type = "button";
    replace.className = "link-button";
    replace.textContent = "Replace";
    replace.addEventListener("click", pickPhoto);
    square.append(replace);
  }
}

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
