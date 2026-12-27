const CACHE_NAME = 'krikbuzz-live-v14';
const SCORECARD_CACHE = 'krikbuzz-scorecards-v12';

const APP_SHELL = [
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg',
  '/images/stadium-hero.jpg',
  '/images/flag-ind.jpg',
  '/images/flag-aus.svg',
  '/images/flag-eng.jpg',
  '/images/jersey-ind.png',
  '/images/jersey-aus.svg',
  '/images/jersey-eng.svg',
  '/images/head-axar.png',
  '/images/head-rohit.png',
  '/images/head-virat.png',
  '/images/head-suryakumar.png',
  '/images/head-bumrah.png',
  '/images/head-travis-head.png',
  '/images/head-cummins.png',
];

async function cacheAppShell() {
  // The first navigation and its Next.js chunks load before this worker controls the page.
  const cache = await caches.open(CACHE_NAME);
  const page = await fetch('/', { cache: 'reload' });
  if (!page.ok) throw new Error('Unable to cache match centre');
  const html = await page.clone().text();
  const assets = new Set(APP_SHELL);
  for (const [, path] of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
    assets.add(path);
  }
  await cache.addAll([...assets]);
  await cache.put('/', page);
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheAppShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== SCORECARD_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with offline cache fallback for match APIs
  if (url.pathname.startsWith('/api/matches')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(SCORECARD_CACHE).then((cache) => cache.put(request, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ||
              new Response(JSON.stringify({ offline: true }), {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
              })
          )
        )
    );
    return;
  }

  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return;

  // Always network-first for HTML pages so rebuilds show immediately
  if (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match('/')))
    );
    return;
  }

  // Cache-first for static images/assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    event.waitUntil(
      self.registration.showNotification(data.title || 'WICKET! Krikbuzz Live', {
        body: data.body || 'A wicket just fell in the live match!',
        icon: data.icon || '/icon-192.svg',
        badge: '/icon-192.svg',
        tag: data.tag || 'wicket-alert',
        data: { url: '/' },
      })
    );
  } catch {
    // ignore malformed push payload
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('/');
    })
  );
});
