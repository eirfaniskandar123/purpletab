/*
 * LocalTab service worker: lets the site open offline and be installed as an app.
 * - Only same-origin GET requests are handled. Ads, analytics and other sites are never touched.
 * - Pages: network first, so visitors always get the latest version; the cached copy is used offline.
 * - Build files (/_next/static, icons): cache first. Their names change with every release.
 * - /vendor (Bootstrap and fonts for the Theme Studio preview): cache first. Bump VERSION when they or the app icons change.
 * - /ai (the AI tools' engine and models, 4 to 11 MB each): cache first, so each downloads once. Its file names change with each version.
 * - Your images are never fetched over the network, so they are never cached here.
 */
const VERSION = "v3";
const STATIC = `pt-static-${VERSION}`;
const PAGES = `pt-pages-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(["/", "/offline"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("pt-") && k !== STATIC && k !== PAGES).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) (await caches.open(STATIC)).put(request, res.clone());
  return res;
}

async function networkFirst(request) {
  try {
    const res = await fetch(request);
    if (res.ok && res.type === "basic" && !res.redirected) (await caches.open(PAGES)).put(request, res.clone());
    return res;
  } catch {
    return (await caches.match(request, { ignoreSearch: true })) || (await caches.match("/offline")) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/cdn-cgi/")) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/vendor/") || url.pathname.startsWith("/ai/") || /\.(?:png|ico|svg|woff2)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});
