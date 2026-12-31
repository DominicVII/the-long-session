// The Forge — Offline Service Worker (zero network calls after install)
const CACHE = 'onu-forge-pwa-v1';
const ASSETS = [
  './forge.html',
  './manifest.webmanifest',
  './assets/icons/forge.svg',
  './assets/icons/forge-192.png',
  './assets/icons/forge-512.png',
  './vendor/fonts/fonts.css',
  './js/util.js',
  './js/engine/sandbox.js',
  './js/engine/cosmology.js',
  './js/engine/forge.js',
  './js/ui/forge_app.js',
  './js/ui/forge_pwa.js',
  './js/game/workspace.js',
  './js/game/real_research.js',
  './js/game/generative_speech.js',
  './js/game/speech_lexicon.js',
  './js/game/academic_lexicon.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => caches.match('./forge.html'));
    })
  );
});
