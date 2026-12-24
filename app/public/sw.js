// Offline shell: the network always wins; the cache only serves pages when there is no connection.
// Nothing under /api/ is ever cached.
const CACHE = "jobsprache-shell";
const MAX_ENTRIES = 40; // old builds are dropped, oldest first

async function store(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map((key) => cache.delete(key)));
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        // A full or blocked cache must not turn a good answer into a failed request.
        if (response.ok) await store(event.request, response.clone()).catch(() => {});
        return response;
      })
      .catch(async () => (await caches.match(event.request)) ?? Response.error()),
  );
});
