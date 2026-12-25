// Newest version when there is internet, saved copy when there is not.
const CACHE = "easy-pot";
const FILES = ["./", "app.css", "app.js", "cooker.js", "help.js", "recipes.json", "manifest.webmanifest",
  "fonts/hyperlegible.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, { cache: "no-cache" }).then((res) => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    });
    if (!saved) return fresh;
    const slow = new Promise((ok) => setTimeout(ok, 2500, saved));
    return Promise.race([fresh, slow]).catch(() => saved);
  })());
});
