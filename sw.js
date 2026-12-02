/* Nexsora AI service worker — network-first so UI updates are never stale */
const VERSION = "ainexora-v12";
const SHELL = [
  "/",
  "/download.html",
  "/styles.css",
  "/app.js",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/downloads/")) return;

  const update = (copy) => {
    if (copy && copy.ok) caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
  };

  // Navigations: always try the network first. The cache is only an offline fallback.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => { update(res.clone()); return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("/")))
    );
    return;
  }

  // Assets: cache-first, but refresh in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        fetch(req).then((res) => update(res)).catch(() => {});
        return cached;
      }
      return fetch(req).then((res) => { update(res.clone()); return res; })
        .catch(() => caches.match("/"));
    })
  );
});
