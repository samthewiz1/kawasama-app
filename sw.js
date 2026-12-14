// =====================================================================
//  SERVICE WORKER: a tiny helper the phone keeps even when the app is
//  closed. Its only job: show a notification when one arrives, and open
//  the app on the Daily tab when you tap it.
//  (It doesn't save copies of the app, so updates still show up as usual.)
// =====================================================================

// A notification arrived: show it on the lock screen
self.addEventListener("push", (event) => {
  const message = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(message.title || "Kawasama", {
      body: message.body || "",
      icon: "icon.png",
    })
  );
});

// You tapped the notification: open the app (or bring it forward) on Daily
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const open = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const app of open) {
      app.postMessage("open-daily");
      return app.focus();
    }
    return clients.openWindow("./?open=daily");
  })());
});
