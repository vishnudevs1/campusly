const SHELL = "campusly-shell-v6";
const PAGES = "campusly-pages-v6";
const SHELL_URLS = ["/", "/home", "/notes", "/events", "/manifest.webmanifest", "/icons/icon-192.png", "/brand/lockup.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== SHELL && key !== PAGES && key !== "campusly-notes").map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("push", (event) => {
  let data = { title: "Campusly", body: "You have a reminder" };
  try {
    if (event.data) data = event.data.json();
  } catch {
    data = { title: "Campusly", body: event.data ? event.data.text() : "You have a reminder" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Campusly", {
      body: data.body || "",
      data,
      actions: data.reminderId
        ? [
            { action: "snooze-10m", title: "Snooze 10 min" },
            { action: "snooze-1h", title: "Snooze 1 hour" },
            { action: "snooze-tomorrow", title: "Tomorrow" },
          ]
        : [],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const snooze = event.action === "snooze-10m" ? "10m" : event.action === "snooze-1h" ? "1h" : event.action === "snooze-tomorrow" ? "tomorrow" : "";
  event.waitUntil(
    (async () => {
      if (snooze && data.reminderId) {
        await fetch(`/api/planner/${data.reminderId}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action: "snooze", snooze }),
        }).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(data.href || "/planner");
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).catch(() =>
        caches.open("campusly-notes").then((cache) => cache.match(request)).then((cached) => cached || new Response("Offline", { status: 503 })),
      ),
    );
    return;
  }
  const hashed = url.pathname.startsWith("/_next/static/");
  if (hashed) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(PAGES).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })),
    );
    return;
  }
  const isDocument = request.mode === "navigate" || request.destination === "document";
  event.respondWith(
    fetch(request, isDocument ? { cache: "no-store" } : undefined)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(PAGES).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/"))),
  );
});
