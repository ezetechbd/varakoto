/* ভাড়া কত? — অফলাইন ক্যাশিং সার্ভিস ওয়ার্কার */
const CACHE_NAME = 'bhara-koto-v6';

const APP_SHELL = [
  './',
  './index.html',
  './privacy.html',
  './style.css',
  './logic.js',
  './app.js',
  './assistant-logic.js',
  './assistant.js',
  './data/routes.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // নেভিগেশন রিকোয়েস্ট: আগে ক্যাশ, নাহলে নেটওয়ার্ক, শেষ ভরসা index.html
  if (request.mode === 'navigate') {    event.respondWith(
      caches
        .match('./index.html', { ignoreSearch: true })
        .then((cached) => cached || fetch(request))
        .catch(() =>
          caches
            .match('./index.html', { ignoreSearch: true })
            .then((fallback) => fallback || caches.match('./'))
        )
    );
    return;
  }

  // বাকি সব অ্যাসেট: cache-first, পেছনে নেটওয়ার্ক থেকে ক্যাশ রিফ্রেশ
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.destination === 'document') {
            return caches.match('./index.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
