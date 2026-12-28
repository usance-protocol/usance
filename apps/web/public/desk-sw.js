self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data && event.notification.data.href;
  const target = new URL(
    typeof path === "string" && path.startsWith("/desk") ? path : "/desk",
    self.location.origin
  );
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const desk = windows.find((client) => new URL(client.url).pathname.startsWith("/desk"));
      if (desk === undefined) return self.clients.openWindow(target.href);
      desk.postMessage({ type: "usance-open", href: target.pathname });
      return desk.focus();
    })
  );
});
