// Vite injects the entry assets and a unique cache name into the production build.
const SHELL_CACHE = 'neuro-portal-build-development';
const SHELL_ASSETS = [];
const ASSET_CACHE = 'neuro-portal-assets-v1';
const STATIC_DESTINATIONS = ['script', 'style', 'image', 'font', 'worker', 'manifest'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_ASSETS.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('neuro-portal-') && key !== SHELL_CACHE && key !== ASSET_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin
    || url.pathname.startsWith('/drive-stream/') || request.headers.has('Authorization')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cached = await (await caches.open(SHELL_CACHE)).match('/index.html');
      return cached ?? new Response('Abra o aplicativo com conexão para preparar o acesso offline.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }));
    return;
  }

  const isBuildAsset = url.pathname.startsWith('/assets/');
  if (!isBuildAsset && !STATIC_DESTINATIONS.includes(request.destination)
    && !url.pathname.endsWith('.wasm')) return;

  event.respondWith((async () => {
    const shell = await caches.open(SHELL_CACHE);
    const cache = await caches.open(ASSET_CACHE);
    const cached = await shell.match(request, { ignoreVary: true }) ?? await cache.match(request);
    if (isBuildAsset && cached) return cached;

    let response;
    try {
      response = await fetch(request);
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
    const type = response.headers.get('content-type') ?? '';
    const isScript = ['script', 'worker'].includes(request.destination);
    const validType = isScript ? /javascript|ecmascript/.test(type)
      : request.destination === 'style' ? type.startsWith('text/css') : !type.startsWith('text/html');
    if (response.status === 200 && validType) {
      try {
        await cache.put(request, response.clone());
      } catch {
        // The resource is still usable if the browser cannot store another copy.
      }
    }
    return response;
  })());
});
