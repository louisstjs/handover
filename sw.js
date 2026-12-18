'use strict';
/* Keeps this app's own files so it opens with no signal.
   Only the files listed here are ever stored: never anything typed into the app, never another site's files. */
const PREFIX = 'handover-';
const CACHE = PREFIX + 'v9'; /* change on every release so phones take the new files together */
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'cabin.woff2',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const KEEP = new Set(FILES.map((f) => new URL(f, self.registration.scope).href));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

/* Remove only this app's older copies: other apps on the same github.io address keep theirs. */
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Network first, so updates arrive on the next open. The stored copy is used only when offline.
   Requests to other origins are left alone. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  /* Only this app's own http(s) files. A board photo or PDF is a blob: URL held in memory and is never stored here. */
  const url = new URL(req.url);
  if (req.method !== 'GET' || !/^https?:$/.test(url.protocol) || url.origin !== self.location.origin) return;
  /* Offline, app.js?anything still finds app.js. Online, only a plain request may update the stored copy,
     so a request with a query string can never replace one of the app's own files. */
  const plain = !url.search;
  url.search = '';
  const key = url.href;
  e.respondWith(fetch(req, { cache: 'no-cache' })
    .then((res) => {
      if (plain && res.ok && res.type === 'basic' && KEEP.has(key)) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)));
      }
      return res;
    })
    .catch(() => caches.open(CACHE).then((c) => c.match(key).then((hit) => hit || (req.mode === 'navigate' ? c.match('index.html') : Response.error())))));
});
