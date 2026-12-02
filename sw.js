// Caddio Service Worker: macht die App offline nutzbar.
// Bei jeder neuen Version VERSION erhöhen, dann holen sich alle Geräte die neue Fassung.
const VERSION = 'caddio-v4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const RUNTIME = 'caddio-runtime';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key !== VERSION && key !== RUNTIME).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Wetterdaten immer live, nie aus dem Speicher.
  if (url.hostname === 'api.open-meteo.com') return;
  // Die App selbst: erst online versuchen (für Updates), offline aus dem Speicher.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(VERSION).then(cache => cache.put('./index.html', copy));
      return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
    return;
  }
  // Texterkennung (Tesseract) nach dem ersten Laden auch offline bereithalten.
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'tessdata.projectnaptha.com') {
    event.respondWith(caches.open(RUNTIME).then(cache => cache.match(request).then(hit => hit || fetch(request).then(response => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    }))));
  }
});
