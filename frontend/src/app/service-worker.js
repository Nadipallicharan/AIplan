/* Static assets only. Private API, auth and PDF traffic never enter this cache. */
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("studymind-") && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    url = new URL(r.url);
  if (
    r.method !== "GET" ||
    url.origin !== location.origin ||
    r.headers.has("Authorization") ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (r.mode === "navigate") {
    event.respondWith(fetch(r).catch(() => caches.match("/index.html")));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(r).then((hit) => hit || fetch(r)));
  }
});
