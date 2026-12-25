// Newest version when there is internet, saved copy when there is not.
const CACHE = "easy-pot-2";
const FILES = ["./", "app.css", "app.js", "cooker.js", "groceries.js", "help.js", "recipes.json", "manifest.webmanifest",
  "fonts/hyperlegible.woff2", "fonts/bricolage.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(FILES);
    await c.addAll(await (await fetch("food/all.json")).json());
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(caches.delete("easy-pot").then(() => self.clients.claim())));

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
    if (/\/(food|fonts)\//.test(url.pathname)) { fresh.catch(() => {}); return saved; } // show pictures at once
    const slow = new Promise((ok) => setTimeout(ok, 2500, saved));
    return Promise.race([fresh, slow]).catch(() => saved);
  })());
});
