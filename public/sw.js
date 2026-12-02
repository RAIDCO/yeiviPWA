/* Service Worker de Estante PWA
 * Estrategias claras de caché:
 * 1. Cache-First: App Shell, íconos, manifiesto, /_next/static/* y portadas de Open Library
 * 2. Network-First con respaldo offline: navegación HTML y lectura GET /api/books
 * 3. Stale-While-Revalidate: búsquedas en Open Library GET /api/search
 * + Background Sync ("estante-sync") y actualización controlada ("SKIP_WAITING")
 */

const SW_VERSION = "estante-v2.0.1";
const STATIC_CACHE = `estante-static-${SW_VERSION}`;
const DATA_CACHE = `estante-data-${SW_VERSION}`;
const COVERS_CACHE = `estante-covers-${SW_VERSION}`;
const VALID_CACHES = [STATIC_CACHE, DATA_CACHE, COVERS_CACHE];

const APP_SHELL = [
  "/",
  "/manifest.json",
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon.svg",
];

// 1. Instalación: precarga el App Shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => {
        if (!self.registration.active) return self.skipWaiting();
      })
  );
});

// 2. Activación: limpia cachés antiguos
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !VALID_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request, cacheName, maxItems) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
    if (maxItems) {
      const keys = await cache.keys();
      if (keys.length > maxItems) {
        await Promise.all(
          keys.slice(0, keys.length - maxItems).map((k) => cache.delete(k))
        );
      }
    }
  }
  return response;
}

async function networkFirst(request, isNavigation) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(DATA_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;

    if (isNavigation) {
      return (await caches.match("/")) || (await caches.match("/offline.html"));
    }

    return new Response(JSON.stringify({ offline: true }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(DATA_CACHE);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  return (
    cached ||
    (await network) ||
    new Response(JSON.stringify({ offline: true, results: [] }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    })
  );
}

// 3. Interceptación de peticiones GET
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Portadas de libros desde Open Library -> Cache-First (hasta 80 portadas)
  if (url.hostname === "covers.openlibrary.org") {
    event.respondWith(cacheFirst(request, COVERS_CACHE, 80));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // No cachear autenticación ni salud de BD
  if (url.pathname.startsWith("/api/auth") || url.pathname === "/api/health") {
    return;
  }

  // Búsquedas en Open Library -> Stale-While-Revalidate
  if (url.pathname.startsWith("/api/search")) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Biblioteca de libros -> Network-First
  if (url.pathname.startsWith("/api/books")) {
    event.respondWith(networkFirst(request, false));
    return;
  }

  // Assets estáticos e íconos -> Cache-First
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json"
  ) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Navegación HTML -> Network-First con respaldo offline
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, true));
  }
});

// 4. Background Sync al recuperar señal
self.addEventListener("sync", (event) => {
  if (event.tag === "estante-sync") {
    event.waitUntil(
      self.clients
        .matchAll({ includeUncontrolled: true, type: "window" })
        .then((clients) => {
          clients.forEach((c) => c.postMessage({ type: "SYNC_NOW" }));
        })
    );
  }
});

// 5. Mensajes de control desde la app
self.addEventListener("message", (event) => {
  const type = event.data?.type;
  if (type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (type === "GET_INFO" && event.ports[0]) {
    event.waitUntil(
      Promise.all(
        VALID_CACHES.map(async (name) => {
          const cache = await caches.open(name);
          const keys = await cache.keys();
          return { name, count: keys.length };
        })
      ).then((cachesInfo) => {
        event.ports[0].postMessage({ version: SW_VERSION, caches: cachesInfo });
      })
    );
  }
});
