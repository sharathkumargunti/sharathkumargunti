/* Offline shell for the site.
 *
 * Two strategies, chosen by what the file is:
 *   - hashed assets (/assets/<name>.<hash>.css|js, fonts, images): cache first,
 *     forever. A hashed name can never change contents, so this is always safe.
 *   - pages and JSON: network first, falling back to the cache, then to
 *     /offline.html. A deploy is visible on the next load, not a week later.
 *
 * __VERSION__ is replaced with the build id at deploy time, which is what makes
 * a new deploy throw the old cache away.
 */
const VERSION = '__VERSION__';
const CACHE = `skg-${VERSION}`;
const OFFLINE = '/offline.html';

const SHELL = ['/', '/notes', '/about', '/privacy', '/offline.html', '/site.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Individually, so one 404 does not fail the whole install.
    await Promise.all(SHELL.map((url) => cache.add(url).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // Hashed assets never change: serve from cache, fill it once.
  if (/^\/assets\//.test(url.pathname) && /\.(css|js|woff2|png|jpg|webp|svg)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const hit = await caches.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) (await caches.open(CACHE)).put(request, res.clone());
      return res;
    })());
    return;
  }

  // Everything else: network first, cache as the fallback.
  event.respondWith((async () => {
    try {
      const res = await fetch(request);
      if (res.ok && res.type === 'basic') (await caches.open(CACHE)).put(request, res.clone());
      return res;
    } catch {
      const hit = await caches.match(request);
      if (hit) return hit;
      if (request.mode === 'navigate') {
        const offline = await caches.match(OFFLINE);
        if (offline) return offline;
      }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
