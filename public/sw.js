// Caches only the public app shell (same-origin). Never touches Horizon/Friendbot or any API.
const CACHE = 'kajkopay-shell-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && (k.startsWith('kajkopay-shell-') || k === 'amberpay-shell-v1')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return; // bypass cross-origin
  // network-first: updates apply immediately; cache is only an offline UI shell
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match('./'))));
});
