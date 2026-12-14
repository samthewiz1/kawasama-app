// =====================================================================
//  DAILY REMINDERS: a notification at 5 PM (your own clock) if you
//  haven't taken today's photo. This file turns them on for this phone.
//  The sending happens at Supabase (supabase/functions/daily-reminder).
// =====================================================================

// Notifications need three things from the phone. iPhones only have them
// when the app is opened from the home screen (not from Safari itself).
function remindersSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// Run when you sign in: show the right button or message for this phone
async function setupReminders() {
  if (!remindersSupported()) {
    showReminders("Open Kawasama from your home screen to turn on daily reminders.", { button: false });
    return;
  }
  const helper = await navigator.serviceWorker.register("sw.js");

  if (Notification.permission === "denied") {
    showReminders("Notifications are blocked. Turn them on in your phone's Settings → Notifications → Kawasama.", { button: false });
  } else if (Notification.permission === "granted") {
    // Already on: re-save this phone's address (it also updates your time zone if you've travelled)
    const address = await helper.pushManager.getSubscription();
    if (address) {
      await saveAddress(address);
      showReminders("Daily reminders are on: 5 PM, only if you haven't taken your photo yet.", {});
    } else {
      showReminders("", { button: true });
    }
  } else {
    showReminders("", { button: true });
  }
}

// "Turn on daily reminders": ask permission, then get this phone's address
document.getElementById("reminders-on").addEventListener("click", async () => {
  showReminders("Turning on…", { button: false });
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      showReminders("No problem. To turn them on later, allow notifications for Kawasama in your phone's Settings.", { button: false });
      return;
    }
    const helper = await navigator.serviceWorker.ready;
    const address = await helper.pushManager.subscribe({
      userVisibleOnly: true, // a promise to Apple: every message shows a visible notification
      applicationServerKey: fromBase64Url(CONFIG.pushPublicKey),
    });
    await saveAddress(address);
    showReminders("Daily reminders are on: 5 PM, only if you haven't taken your photo yet.", {});
  } catch (problem) {
    showReminders("Couldn't turn on reminders. Try again in a moment.", { button: true });
  }
});

// Save this phone's notification address (and time zone) in Supabase
async function saveAddress(address) {
  const { endpoint, keys } = address.toJSON();
  const { error } = await db.from("push_subscriptions").upsert(
    { endpoint, user_id: currentUserId, p256dh: keys.p256dh, auth: keys.auth, time_zone: myTimeZone() },
    { onConflict: "endpoint" }
  );
  if (error) throw error;
}

// Show a message, and/or the "Turn on" button
function showReminders(message, { button = false }) {
  setText("reminders-status", message);
  document.getElementById("reminders-on").classList.toggle("hidden", !button);
}

// Notification keys are written in "base64url"; the phone wants raw bytes
function fromBase64Url(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

// Tapping a notification while the app is already open: go to Daily
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data === "open-daily" && signedIn) showView("daily");
  });
}
