const CACHE_NAME = 'aura-v10';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles/main.css',
  './styles/variables.css',
  './app.js',
  './manifest.json',
  './services/localizationService.js',
  './locales/en.json',
  './locales/es.json',
  './locales/fr.json',
  './locales/de.json',
  './locales/pt.json',
  './locales/ja.json',
  './locales/ko.json',
  './locales/ar.json',
  './locales/hi.json',
  './locales/it.json'
];

// Install Lifecycle Event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[ServiceWorker] Pre-caching offline asset shell');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate Lifecycle Event
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) {
            console.log('[ServiceWorker] Removing legacy cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Intercept Network Requests
self.addEventListener('fetch', event => {
  // Only cache GET operations. Do NOT attempt to intercept/cache POST api calls (chat, context, vision).
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Network-first strategy for locale files — ensures translations are always fresh
  // when the user is online, with cached fallback for offline use.
  if (url.pathname.includes('/locales/') && url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Offline: serve from cache
          return caches.match(event.request);
        })
    );
    return;
  }

  // Cache-first strategy for all other static assets
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse; // Return cached shell asset
        }
        
        return fetch(event.request).then(networkResponse => {
          // Check if response is valid before caching
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }
          
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
          });
          
          return networkResponse;
        }).catch(() => {
          // Graceful fallback for offline page loading
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});
