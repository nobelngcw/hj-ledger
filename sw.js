/* 黃家賬戶 service worker v1.0
   畫面檔案：先抓網路上最新的，沒網路才用快取；資料 API（Google）不經過這裡。 */
const CACHE = "hjledger-v1.4.2";
const SHELL = ["./", "./index.html", "./parse.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./logo-full.png", "./logo-a.png", "./favicon-32.png", "./splash-coin.png", "./splash-cloud-l.png", "./splash-cloud-r.png", "./splash-seal.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("hjledger-") && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request).then(m => m || caches.match("./index.html"))));
});
