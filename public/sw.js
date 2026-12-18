const CACHE_NAME = 'puente-pwa-v2';
const FONT_CACHE = 'puente-fonts-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './icon.svg',
];

function resolveScopedUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        // Cache each core asset independently so one failed fetch never aborts installation
        await Promise.allSettled(
          CORE_ASSETS.map(async (assetPath) => {
            try {
              const url = resolveScopedUrl(assetPath);
              const response = await fetch(url, { cache: 'no-cache' });
              if (response && response.ok && response.status === 200) {
                await cache.put(url, response.clone());
              }
            } catch {
              // Skip individual asset errors gracefully
            }
          })
        );
      } catch {
        // Ignore storage errors (e.g. private browsing quota)
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== FONT_CACHE)
            .map((key) => caches.delete(key))
        );
      } catch {
        // Ignore cache cleanup errors
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle http(s) requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Skip Vite dev / HMR internal paths so dev reloads never break
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('/node_modules/')
  ) {
    return;
  }

  // Cache-first for Google Fonts stylesheets and font files
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(FONT_CACHE);
          const cached = await cache.match(request);
          if (cached) return cached;

          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          const cached = await caches.match(request).catch(() => undefined);
          return cached || new Response('', { status: 204 });
        }
      })()
    );
    return;
  }

  // Only cache same-origin app shell and static assets
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with resilient offline index fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok && networkResponse.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, networkResponse.clone()).catch(() => {});
            cache.put(resolveScopedUrl('./index.html'), networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          try {
            const cache = await caches.open(CACHE_NAME);
            const fallback =
              (await cache.match(request)) ||
              (await cache.match(resolveScopedUrl('./index.html'))) ||
              (await cache.match(resolveScopedUrl('./')));
            if (fallback) return fallback;
          } catch {
            // Fall through to clean offline message instead of throwing
          }
          return new Response(
            '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Puente</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1E2C29;color:#E8EEEC;font-family:system-ui,sans-serif;text-align:center;padding:24px"><div><h1 style="margin:0 0 8px">Puente</h1><p style="margin:0;opacity:.85">Sin conexión. Vuelve a conectar una vez para guardar la app sin conexión.</p></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // Same-origin static assets (JS/CSS/images): cache-first with background refresh,
  // never caching error responses and never returning undefined
  event.respondWith(
    (async () => {
      let cached;
      try {
        const cache = await caches.open(CACHE_NAME);
        cached = await cache.match(request);

        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok && response.status === 200 && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkFetch);
          return cached;
        }

        const networkResponse = await networkFetch;
        if (networkResponse) return networkResponse;
      } catch {
        if (cached) return cached;
      }

      return Response.error();
    })()
  );
});
