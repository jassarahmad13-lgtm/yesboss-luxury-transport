const CACHE_NAME = "yesboss-shell-v35-service-catalog";
const APP_SHELL = [
  "/",
  "/index.html",
  "/app.js",
  "/customer.js",
  "/yesboss-chat.js",
  "/service-catalog-management.js",
  "/finance-operations.js",
  "/customer-crm.js",
  "/invoice-management.js",
  "/payroll-management.js",
  "/fleet-cost-operations.js",
  "/style.css",
  "/manifest.webmanifest",
  "/yesboss-icon.svg",
  "/yesboss-splash-car.svg",
  "/brand-theme.css"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Never intercept Supabase, authentication, storage, or non-GET traffic.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/storage/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
        }
        return response;
      }).catch(() => caches.match("/index.html"))
    );
    return;
  }

  // Prefer the latest deployed assets; use the cached copy only when offline.
  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request))
  );
});
