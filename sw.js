/* Focusfamily service worker: lets the app be added to the home screen and opened again without a connection.
   Network first (so updates arrive at once), the last copy from the cache when offline. Only this site's own files. */
const CACHE = "focusfamily-v1";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all([   // the page is asked for once and kept under both of its names
  fetch("./").then(r => r.ok && Promise.all([c.put("./", r.clone()), c.put("./index.html", r)])), c.addAll(["./manifest.webmanifest", "./assets/icon-192.png", "./js/qr.js"])]).catch(() => {}))) });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith("/config.js")) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)) } return r })
    .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
});
