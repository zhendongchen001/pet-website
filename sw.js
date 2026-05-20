/* ========================================
   Pet Health Tracker v2 — Service Worker
   Stale-while-revalidate for app shell
   ======================================== */

const CACHE_NAME = 'pet-health-v2';
const ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/styles.css',
  './js/db.js',
  './js/app.js',
  './manifest.json'
];

// Install: Pre-cache app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    .then(() => self.skipWaiting())
  );
});

// Activate: Clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch: Stale-while-revalidate for app shell, network-first for nav
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  // HTML nav: network first
  if (url.origin === self.location.origin && !url.pathname.includes('.')) {
    event.respondWith(
      fetch(request).then(r => {
        const clone = r.clone();
        caches.open(CACHE_NAME).then(c => c.put(request, clone));
        return r;
      }).catch(() => caches.match(request))
    );
    return;
  }

  // App shell assets: cache first with network update
  if (ASSETS.some(a => url.pathname.endsWith(a.replace('./', '')))) {
    event.respondWith(
      caches.match(request).then(cached => {
        const fetchPromise = fetch(request).then(r => {
          caches.open(CACHE_NAME).then(c => c.put(request, r.clone()));
          return r;
        });
        return cached || fetchPromise;
      })
    );
    return;
  }

  // CDN / external: network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
