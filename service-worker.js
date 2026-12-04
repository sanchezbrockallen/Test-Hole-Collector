const CACHE_NAME = "test-hole-collector-v138";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./pdf-fix.css",
  "./app.js",
  "./report-layout.js?v=138",
  "./report-layout.css?v=138",
  "./app.js?v=138",
  "./styles.css?v=138",
  "./map-geometry.js?v=138",
  "./map-view.js?v=138",
  "./project-report.js?v=138",
  "./project-site-map.js?v=138",
  "./aerial-fix.js?v=138",
  "./pdf-map-snapshot.js?v=138",
  "./manifest.json",
  "./icon.svg",
  "./assets/icons/safescan-180.png",
  "./assets/icons/safescan-192.png",
  "./assets/icons/safescan-32.png",
  "./assets/icons/safescan-512.png",
  "./assets/icons/safescan-maskable-512.png",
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
