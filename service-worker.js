const CACHE_NAME = "test-hole-collector-v136";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./pdf-fix.css",
  "./app.js",
  "./report-layout.js?v=136",
  "./report-layout.css?v=136",
  "./app.js?v=136",
  "./styles.css?v=136",
  "./map-geometry.js?v=136",
  "./map-view.js?v=136",
  "./project-report.js?v=136",
  "./project-site-map.js?v=136",
  "./aerial-fix.js?v=136",
  "./pdf-map-snapshot.js?v=136",
  "./manifest.json",
  "./icon.svg",
  "./assets/safescan-logo.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }).catch(() =>
      caches.match(event.request).then((cached) => cached || caches.match("./index.html")),
    ),
  );
});
