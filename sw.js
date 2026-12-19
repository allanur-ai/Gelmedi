const CACHE = "maliye-v3";
const FILES = ["./", "./index.html"];
const BEKLEME = 2000; // ms: ağ bu sürede cevap vermezse telefondaki kopya açılır

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f =>
        fetch(new Request(f, { cache: "reload" })).then(r => (r && r.ok ? c.put(f, r) : null)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Önce internet (yeni sürüm hemen gelir). Internet/VPN yoksa ya da yavaşsa telefondaki kopya açılır.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req, { cache: "no-cache" }).then(r => {
      if (r && r.ok) cache.put(req, r.clone());
      return r;
    });
    e.waitUntil(net.catch(() => {}));
    const zaman = new Promise(res => setTimeout(() => res(null), BEKLEME));
    const r = await Promise.race([net.catch(() => null), zaman]);
    if (r) return r;
    const kopya = (await cache.match(req, { ignoreSearch: true })) || (await cache.match("./index.html"));
    if (kopya) return kopya;
    return net.catch(() => Response.error());
  })());
});
