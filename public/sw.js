const CACHE_NAME = 'tempo-studio-v3';
const STATIC_ASSETS = [
  '/manifest.json',
];

// Install - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch - network first for navigations and RSC, cache first for hashed static assets
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Ignore unsupported schemes and third-party requests (browser extensions, etc.)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;

  const isApi = url.pathname.startsWith('/api/');
  const isRsc = url.searchParams.has('_rsc')
    || request.headers.get('RSC') === '1'
    || request.headers.get('Next-Router-Prefetch') === '1';

  // API and Next.js RSC/prefetch data - network only (never cached: stale payloads break client routing)
  if (isApi || isRsc) {
    event.respondWith(
      fetch(request).catch(() => {
        if (isApi) {
          return new Response(JSON.stringify({ error: 'Offline' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      })
    );
    return;
  }

  // Navigations (HTML) - network first, cached per URL only as offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const copy = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(request, copy);
            } catch {
              // Ignore cache write errors
            }
          }
          return response;
        } catch {
          const cached = (await caches.match(request)) || (await caches.match('/'));
          return cached || new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // Hashed static assets and icons only - cache first
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:png|jpe?g|webp|avif|svg|ico|woff2?|css|js)$/i.test(url.pathname);

  if (!isStaticAsset) return;

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, copy);
        } catch {
          // Ignore cache write errors (e.g. opaque/unsupported responses)
        }
      }
      return response;
    })()
  );
});

// Background sync for timer data
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-timer-data') {
    event.waitUntil(syncTimerData());
  }
});

async function syncTimerData() {
  try {
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.postMessage({ type: 'SYNC_TIMER_DATA' });
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

// Push notifications (for timer completion)
self.addEventListener('push', (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || 'O seu timer terminou!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'timer-complete',
    requireInteraction: true,
    actions: [
      { action: 'open', title: 'Abrir app' },
      { action: 'dismiss', title: 'Dispensar' },
    ],
    data: data.url || '/',
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'tempo / studio', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'open') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clients) => {
        if (clients.length > 0) {
          return clients[0].focus();
        }
        return self.clients.openWindow(event.notification.data || '/');
      })
    );
  }
});

// Periodic background sync (requires periodic-background-sync permission)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'periodic-timer-sync') {
    event.waitUntil(syncTimerData());
  }
});