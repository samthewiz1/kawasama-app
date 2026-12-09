// =====================================================================
//  LOCATION: the distance between you two.
//  Your phone's location is ROUNDED to about 10 km before it's saved,
//  so the database never knows where you actually are.
// =====================================================================

const SHARING_KEY = "kawasama-sharing-location"; // this phone remembers you chose to share

// ---------- Rounding: the privacy step ----------
// One decimal place on the map grid is about 11 km. Rounding here, on the
// phone, means your exact location never leaves your phone.
function roundCoordinate(value) {
  return Math.round(value * 10) / 10;
}

// ---------- Distance on a round planet (the "haversine" formula) ----------
// A straight line on a flat map would be wrong, because the Earth is a ball.
// This works out the distance along the Earth's curved surface.
function distanceKm(lat1, lng1, lat2, lng2) {
  const earthRadiusKm = 6371;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

// ---------- Load both locations and show the distance ----------
async function loadDistance() {
  const { data, error } = await db.from("locations").select("user_id, lat, lng, updated_at");
  if (error) {
    showDistance("", "Couldn't load locations. Try again in a moment.");
    return;
  }

  const otherId = Object.keys(CONFIG.people).find((id) => id !== currentUserId);
  const otherName = CONFIG.people[otherId] || "the other person";
  const mine = data.find((row) => row.user_id === currentUserId);
  const theirs = data.find((row) => row.user_id === otherId);

  // Buttons: "Share" if you haven't shared, "Stop sharing" if you have
  document.getElementById("share-location").classList.toggle("hidden", Boolean(mine));
  document.getElementById("stop-sharing").classList.toggle("hidden", !mine);

  if (mine && theirs) {
    const km = distanceKm(mine.lat, mine.lng, theirs.lat, theirs.lng);
    showDistance(formatDistance(km), `${otherName}'s location updated ${timeAgo(theirs.updated_at)}`);
  } else if (mine) {
    showDistance("", `Waiting for ${otherName} to share location.`);
  } else if (theirs) {
    showDistance("", `${otherName} is sharing location. Share yours to see the distance.`);
  } else {
    showDistance("", "Share your location to see how far apart you are.");
  }
}

function showDistance(bigText, smallText) {
  setText("distance-text", bigText);
  setText("distance-detail", smallText);
}

// "3,712 km · 2,307 mi apart". Under 20 km the rounding is too rough to say more.
function formatDistance(km) {
  if (km < 20) return "Less than 20 km · 12 mi apart";
  const miles = km * 0.621371;
  const n = (x) => Math.round(x).toLocaleString("en-US");
  return `${n(km)} km · ${n(miles)} mi apart`;
}

// "just now", "5 minutes ago", "2 hours ago", "3 days ago"
function timeAgo(isoTime) {
  const minutes = Math.floor((Date.now() - Date.parse(isoTime)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// ---------- Share your location ----------
// Asks the phone where you are (it shows a permission pop-up the first time),
// rounds it, and saves it.
function shareMyLocation() {
  if (!navigator.geolocation) {
    showDistance("", "This phone or browser can't share location.");
    return;
  }
  setText("distance-detail", "Finding your location…");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { error } = await db.from("locations").upsert({ // "upsert" = add, or replace if already there
        user_id: currentUserId,
        lat: roundCoordinate(position.coords.latitude),
        lng: roundCoordinate(position.coords.longitude),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        setText("distance-detail", "Couldn't save your location. Try again in a moment.");
        return;
      }
      setSharing(true);
      loadDistance();
    },
    (problem) => {
      if (problem.code === problem.PERMISSION_DENIED) {
        setSharing(false);
        setText("distance-detail", "Your phone blocked location for this app. Allow it in your phone's settings, then try again.");
      } else {
        setText("distance-detail", "Couldn't find your location. Try again in a moment.");
      }
    },
    {
      enableHighAccuracy: false, // rough location is plenty: faster, and easier on the battery
      timeout: 15000,            // give up after 15 seconds
      maximumAge: 10 * 60 * 1000 // a location from the last 10 minutes is fine
    }
  );
}

// Called when the app opens or you come back to it: if you chose to share,
// update your location quietly; then show the latest distance.
function refreshLocation() {
  if (isSharing()) shareMyLocation();
  else loadDistance();
}

// ---------- Stop sharing ----------
// Deletes your location from the database completely.
async function stopSharing() {
  setSharing(false);
  const { error } = await db.from("locations").delete().eq("user_id", currentUserId);
  if (error) {
    setText("distance-detail", "Couldn't remove your location. Try again in a moment.");
    return;
  }
  loadDistance();
}

document.getElementById("share-location").addEventListener("click", shareMyLocation);
document.getElementById("stop-sharing").addEventListener("click", stopSharing);

// ---------- This phone's memory of your choice ----------
function isSharing() {
  try { return localStorage.getItem(SHARING_KEY) === "yes"; } catch { return false; }
}
function setSharing(yes) {
  try {
    if (yes) localStorage.setItem(SHARING_KEY, "yes");
    else localStorage.removeItem(SHARING_KEY);
  } catch {}
}
