/* Olive service worker: notification handling (reminders). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow("/");
    }),
  );
});

// Ready for server push (e.g. Vercel cron + web-push) if added later.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "Olive", body: "Time to log a meal" };
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: "/icon-192.png" }));
});
