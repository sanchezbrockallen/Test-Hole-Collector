const CACHE_NAME = "test-hole-collector-v137";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./pdf-fix.css",
  "./app.js",
  "./report-layout.js?v=137",
  "./report-layout.css?v=137",
  "./app.js?v=137",
  "./styles.css?v=137",
  "./map-geometry.js?v=137",
  "./map-view.js?v=137",
  "./project-report.js?v=137",
  "./project-site-map.js?v=137",
  "./aerial-fix.js?v=137",
  "./pdf-map-snapshot.js?v=137",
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
