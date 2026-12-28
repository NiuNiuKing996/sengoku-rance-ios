const CACHE_NAME = 'sengoku-rance-pwa-v1';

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

function withIsolationHeaders(response) {
  if (!response || response.status === 0 || response.type === 'opaque') {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  return new Response(response.body, {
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
    return new Response(file.stream(), { headers });
  } catch (error) {
    console.error(`OPFS file not found: ${relativePath}`, error);
    return new Response('File not found', { status: 404 });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scopeUrl = new URL(self.registration.scope);
  const manualPrefix = scopeUrl.pathname + 'Manual/';
  if (url.pathname.startsWith(manualPrefix)) {
    const relativePath = 'Manual/' + url.pathname.slice(manualPrefix.length);
    event.respondWith(serveOpfsManual(relativePath));
    return;
  }

  // Network-first strategy with offline cache fallback and COOP/COEP headers.
  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(req);
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, networkResponse.clone());
        }
        return withIsolationHeaders(networkResponse);
      } catch (err) {
        const cached = await caches.match(req);
        if (cached) {
          return withIsolationHeaders(cached);
        }
        throw err;
      }
    })()
  );
});
