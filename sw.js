const NAME = 'rz-3';
const SHELL = [
  './', 'css/style.css', 'js/app.js', 'js/words.js', 'icon.svg', 'manifest.webmanifest',
  'fonts/fraunces-latin-opsz-normal.woff2', 'fonts/fraunces-latin-opsz-italic.woff2',
  'fonts/dm-mono-latin-400-normal.woff2', 'fonts/dm-mono-latin-500-normal.woff2'
];
const FIXED = /\/(fonts\/|js\/vendor\/|words\.json$)/;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('rz-') && k !== NAME) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(NAME), fixed = FIXED.test(url.pathname);
    const hit = fixed && await cache.match(e.request);
    if (hit) return hit;
    try {
      const r = await fetch(e.request);
      if (r.status === 200 && r.type === 'basic') e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch (err) {
      const old = await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await cache.match('./'));
      if (old) return old;
      throw err;
    }
  })());
});
