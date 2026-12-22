// Keeps a copy of the planner so it opens with no signal.
// The network goes first, so a new version shows up without bumping anything here.
// The whole app is one page, so the copy can never be half old and half new.
const CACHE = 'planner-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fonts/courier-prime-latin-400-normal.woff2', 'fonts/courier-prime-latin-700-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((all) => Promise.all(all.filter((k) => k.startsWith('planner-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : e.request;
  const kept = () => caches.match(key, { ignoreSearch: true });
  const live = fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
    return r;
  });
  // A weak signal gets three seconds, then the kept copy opens.
  const slow = new Promise((go) => setTimeout(go, 3000)).then(kept).then((r) => r || live);
  e.respondWith(Promise.race([live, slow]).then((r) => r.status >= 500 ? kept().then((k) => k || r) : r)
    .catch(() => kept().then((r) => r || Response.error())));
});
