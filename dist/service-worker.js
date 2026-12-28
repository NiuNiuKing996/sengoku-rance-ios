const CACHE_NAME = 'sengoku-rance-pwa-v5';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

async function buildIsolatedResponse(response) {
  if (!response || response.status === 0 || response.type === 'opaque') {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  // Avoid Safari/WebKit stream-clone and content-length mismatch bugs.
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  const body = await response.arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function serveOpfsManual(relativePath) {
  try {
    const opfsRoot = await navigator.storage.getDirectory();
    const filePath = `game/${relativePath}`;
    const components = filePath.split('/').filter(Boolean);
    let dirHandle = opfsRoot;
    for (let i = 0; i < components.length - 1; i++) {
      dirHandle = await dirHandle.getDirectoryHandle(components[i]);
    }
    const fileHandle = await dirHandle.getFileHandle(components[components.length - 1]);
    const file = await fileHandle.getFile();
    const headers = {
      'Content-Length': file.size.toString(),
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    };
    if (file.type) {
      headers['Content-Type'] = file.type;
    }
    return new Response(await file.arrayBuffer(), { headers });
  } catch (error) {
    console.error(`OPFS file not found: ${relativePath}`, error);
    return new Response('File not found', { status: 404 });
  }
}

function isCacheFirstAsset(pathname) {
  return pathname.endsWith('.wasm') ||
    pathname.endsWith('/xsystem4.js') ||
    pathname.endsWith('.otf') ||
    pathname.endsWith('.ttf') ||
    pathname.includes('/fonts/') ||
    pathname.includes('/lib/');
}

async function fetchAndCache(req) {
  const fetchReq = req.mode === 'navigate'
    ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    : new Request(req.url, { credentials: 'same-origin' });
  const networkResponse = await fetch(fetchReq);
  const isolated = await buildIsolatedResponse(networkResponse);
  if (isolated && isolated.ok) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(req.url, isolated.clone());
    } catch (cacheErr) {
      console.warn('Cache put skipped:', cacheErr);
    }
  }
  return isolated;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scopeUrl = new URL(self.registration.scope);
  const manualPrefix = scopeUrl.pathname + 'Manual/';
  if (url.pathname.startsWith(manualPrefix)) {
    const relativePath = 'Manual/' + url.pathname.slice(manualPrefix.length);
    event.respondWith(serveOpfsManual(relativePath));
    return;
  }

  // Cache-first for large static assets (WASM, fonts, CSS libs) so subsequent launches are instant.
  if (isCacheFirstAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(req.url);
        if (cached) {
          return buildIsolatedResponse(cached);
        }
        try {
          return await fetchAndCache(req);
        } catch (err) {
          console.error('SW asset fetch failed:', req.url, err);
          return new Response('Network error', { status: 503, statusText: 'Service Unavailable' });
        }
      })()
    );
    return;
  }

  // Network-first for HTML/JS/CSS with offline cache fallback.
  event.respondWith(
    (async () => {
      try {
        return await fetchAndCache(req);
      } catch (err) {
        const cached = await caches.match(req.url) || await caches.match(req);
        if (cached) {
          return buildIsolatedResponse(cached);
        }
        console.error('SW fetch failed:', req.url, err);
        return new Response('Network error', { status: 503, statusText: 'Service Unavailable' });
      }
    })()
  );
});
