const CACHE_PREFIX = 'yashi-pwa-';
const CACHE_VERSION = 'v2';
const APP_CACHE = `${CACHE_PREFIX}app-${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-${CACHE_VERSION}`;
const MAX_RUNTIME_ENTRIES = 60;
const APP_SCOPE = self.registration.scope;
const scopedUrl = (path) => new URL(path, APP_SCOPE).href;
const SHELL_FILES = [
  'manifest.webmanifest',
  'apple-touch-icon.png',
  'pwa-icon-192.png',
  'pwa-icon-512.png',
  'filter-preview-sample.jpg',
  'asmita-ambient-loop.mp4',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    const indexUrl = scopedUrl('index.html');
    const response = await fetch(indexUrl, { cache: 'reload' });
    if (!response.ok) throw new Error(`Could not cache the app shell (${response.status}).`);

    const html = await response.clone().text();
    await cache.put(indexUrl, response);

    const buildAssets = new Set();
    for (const match of html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/gi)) {
      const assetUrl = new URL(match[1], indexUrl);
      if (assetUrl.origin === self.location.origin && assetUrl.href.startsWith(APP_SCOPE)) {
        buildAssets.add(assetUrl.href);
      }
    }

    const shellFiles = SHELL_FILES.map(scopedUrl);
    await cache.addAll([...shellFiles, ...buildAssets]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== APP_CACHE && name !== RUNTIME_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function cacheRuntimeResponse(request, response) {
  if (!response.ok || response.type !== 'basic') return response;

  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    while (keys.length > MAX_RUNTIME_ENTRIES) {
      await cache.delete(keys.shift());
    }
  } catch (error) {
    console.warn('An offline resource could not be cached.', error);
  }

  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin || !requestUrl.pathname.startsWith(new URL(APP_SCOPE).pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(APP_CACHE);
          await cache.put(scopedUrl('index.html'), response.clone());
        }
        return response;
      } catch (error) {
        const cachedShell = await caches.match(scopedUrl('index.html'));
        if (cachedShell) return cachedShell;
        throw error;
      }
    })());
    return;
  }

  if (request.destination === 'audio' || request.destination === 'video') return;
  if (!['image', 'script', 'style'].includes(request.destination)) return;
  if (/-full\.webp$/i.test(requestUrl.pathname)) return;

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached && (request.destination === 'script' || request.destination === 'style')) return cached;

    try {
      return await cacheRuntimeResponse(request, await fetch(request));
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});
