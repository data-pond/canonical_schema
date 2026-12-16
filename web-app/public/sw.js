/*
 * Canonical Schemas Classification Explorer — Service Worker
 * Caches immutable Arweave SKOS / Linkset payloads and local published SKOS files.
 */

const ARWEAVE_CACHE = 'canonical-schemas-arweave-v1';
const SKOS_CACHE = 'canonical-schemas-skos-v1';
const SCOPE_PATH = new URL(self.registration.scope).pathname;

const ARWEAVE_HOSTS = new Set([
  'arweave.net',
  'ar-io.dev',
  'permagate.io',
  'g8way.io',
]);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keep = new Set([ARWEAVE_CACHE, SKOS_CACHE]);
    for (const name of await caches.keys()) {
      if (name.startsWith('canonical-schemas-') && !keep.has(name)) {
        await caches.delete(name);
      }
    }
  })());
});

function isSkosAssetPath(pathname) {
  return (
    pathname.startsWith(`${SCOPE_PATH}skos-sources/`) ||
    pathname === `${SCOPE_PATH}skos-manifest.json` ||
    /\.(ttl|turtle|nt|nq|trig|rdf)$/i.test(pathname)
  );
}

function withCacheHeader(response, hit, layer) {
  const headers = new Headers(response.headers);
  headers.set('X-SW-Cache', hit ? 'HIT' : 'MISS');
  headers.set('X-SW-Cache-Layer', layer);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function cacheFirst(request, cacheName, layer, forceRefresh = false) {
  const cache = await caches.open(cacheName);
  if (!forceRefresh) {
    const cached = await cache.match(request);
    if (cached) return withCacheHeader(cached, true, layer);
  }
  const upstream = await fetch(request, { mode: request.url.startsWith(self.location.origin) ? 'same-origin' : 'cors' });
  if (upstream.ok) {
    try {
      await cache.put(request, upstream.clone());
    } catch {
      // Ignore quota / opaque errors
    }
  }
  return withCacheHeader(upstream, false, layer);
}

async function staleWhileRevalidate(request, cacheName, layer) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request).then(async (res) => {
    if (res.ok) {
      try {
        await cache.put(request, res.clone());
      } catch {
        // Ignore quota errors
      }
    }
    return res;
  });
  if (cached) {
    networkPromise.catch(() => {});
    return withCacheHeader(cached, true, layer);
  }
  const res = await networkPromise;
  return withCacheHeader(res, false, layer);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.searchParams.get('sw-bypass') === '1') return;

  // Never intercept Vite dev / HMR assets
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/@') || url.pathname.startsWith('/src/') || url.pathname.startsWith('/node_modules/'))
  ) {
    return;
  }

  const forceRefresh = url.searchParams.get('refresh') === '1' || req.cache === 'reload';

  if (ARWEAVE_HOSTS.has(url.hostname)) {
    event.respondWith(cacheFirst(req, ARWEAVE_CACHE, 'arweave', forceRefresh));
    return;
  }

  if (url.origin === self.location.origin && url.pathname === `${SCOPE_PATH}skos-manifest.json`) {
    event.respondWith(
      forceRefresh
        ? cacheFirst(req, SKOS_CACHE, 'skos', true)
        : staleWhileRevalidate(req, SKOS_CACHE, 'skos'),
    );
    return;
  }

  if (isSkosAssetPath(url.pathname)) {
    event.respondWith(cacheFirst(req, SKOS_CACHE, 'skos', forceRefresh));
  }
});

self.addEventListener('message', (event) => {
  const port = event.ports && event.ports[0];
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'GET_CACHE_STATS') {
    event.waitUntil((async () => {
      const [arCache, skosCache] = await Promise.all([
        caches.open(ARWEAVE_CACHE),
        caches.open(SKOS_CACHE),
      ]);
      const [arKeys, skosKeys] = await Promise.all([arCache.keys(), skosCache.keys()]);
      const payload = {
        arweaveCount: arKeys.length,
        skosCount: skosKeys.length,
        cachedUrls: [...arKeys, ...skosKeys].map((r) => r.url),
      };
      if (port) port.postMessage(payload);
    })());
  } else if (msg.type === 'CLEAR_CACHE') {
    event.waitUntil((async () => {
      await Promise.all([caches.delete(ARWEAVE_CACHE), caches.delete(SKOS_CACHE)]);
      if (port) port.postMessage({ cleared: true });
    })());
  }
});
