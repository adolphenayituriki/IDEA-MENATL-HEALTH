/**
 * Source of /sw.js, written at build time with the current build id and the files to keep.
 *
 * - Pages: network first (fresh content); on a weak or missing connection, the saved copy;
 *   with no saved copy, the offline page with the crisis numbers.
 * - /assets/*: hashed, never change, so cache first.
 * - /api/crisis/contacts: network first, saved copy offline. Other /api calls are never cached:
 *   they carry private data.
 */
export function serviceWorkerSource(version: string, precache: string[]): string {
  return `/* Urumuri service worker. Generated at build time; do not edit. */
const VERSION = ${JSON.stringify(version)};
const PRECACHE = 'urumuri-precache-' + VERSION;
const PAGES = 'urumuri-pages';
const ASSETS = 'urumuri-assets-' + VERSION;
const DATA = 'urumuri-data';
const OFFLINE_URL = '/offline';
const CRISIS_API = '/api/crisis/contacts';
const PRECACHE_URLS = ${JSON.stringify(precache, null, 2)};
const NETWORK_WAIT_MS = 4000;
// Scripts and styles are requested with an Origin header; a saved copy with 'Vary: Origin'
// would otherwise never match offline.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      // One missing file must not stop the crisis page from being saved.
      await Promise.all(
        PRECACHE_URLS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((response) => (response.ok ? cache.put(url, clean(response)) : undefined))
            .catch(() => undefined)
        )
      );
      try {
        const response = await fetch(CRISIS_API, { cache: 'no-store' });
        if (response.ok) await (await caches.open(DATA)).put(CRISIS_API, response);
      } catch (error) {
        // The app has a built-in copy of the numbers too.
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PRECACHE, PAGES, ASSETS, DATA]);
      for (const name of await caches.keys()) {
        if (name.startsWith('urumuri-') && !keep.has(name)) await caches.delete(name);
      }
      // Pages saved by the old version point at its asset files: start fresh after an update.
      await caches.delete(PAGES);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === CRISIS_API) {
    event.respondWith(networkFirst(request, DATA, CRISIS_API));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request, url));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (/\\.(png|ico|svg|webmanifest|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

/** A response that came through a redirect cannot answer a page request: copy it. */
function clean(response) {
  if (!response.redirected) return response;
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

function pageKey(url) {
  return url.origin + (url.pathname.length > 1 ? url.pathname.replace(/\\/+$/, '') : '/');
}

async function page(request, url) {
  const key = pageKey(url);
  const network = fetch(request).then(async (response) => {
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(PAGES);
      await cache.put(key, clean(response.clone()));
    }
    return response;
  });
  network.catch(() => undefined);
  const saved = () => caches.match(key, MATCH);
  try {
    // On a slow connection, show the saved copy after a short wait instead of a blank screen.
    const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, 'timeout'));
    const first = await Promise.race([network, timeout]);
    if (first !== 'timeout') return first;
    const copy = await saved();
    return copy ? copy : await network;
  } catch (error) {
    const copy = await saved();
    if (copy) return copy;
    const crisis = url.pathname.startsWith('/rw') ? '/rw/crisis' : '/crisis';
    if (/\\/crisis$/.test(url.pathname)) {
      const crisisCopy = await caches.match(self.location.origin + crisis, MATCH);
      if (crisisCopy) return crisisCopy;
    }
    return (await caches.match(OFFLINE_URL, MATCH)) || new Response('Offline. Call 112 or 114.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request, MATCH);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) (await caches.open(ASSETS)).put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const hit = await caches.match(request, MATCH);
  const update = fetch(request)
    .then(async (response) => {
      if (response.ok) await (await caches.open(ASSETS)).put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  return hit || (await update) || Response.error();
}

async function networkFirst(request, cacheName, key) {
  try {
    const response = await fetch(request);
    if (response.ok) await (await caches.open(cacheName)).put(key, response.clone());
    return response;
  } catch (error) {
    const hit = await caches.match(key, MATCH);
    if (hit) return hit;
    throw error;
  }
}
`;
}
