/* ভাড়া কত? — ইনস্টলযোগ্য PWA, কিন্তু অনলাইন-মাত্র (নেটওয়ার্ক-মাত্র)
 * এই সার্ভিস ওয়ার্কার অ্যাপটিকে ইনস্টলযোগ্য করে, তবে কোনো ফাইল ক্যাশ করে না:
 * সব অনুরোধ সরাসরি নেটওয়ার্ক থেকে যায়, Cache Storage-এ কিছু রাখা হয় না,
 * তাই ইন্টারনেট ছাড়া অ্যাপ চলে না। চালু হলেই পুরোনো সব ক্যাশ মুছে ফেলা হয়। */
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // নেটওয়ার্ক-মাত্র: ক্যাশ থেকে কিছুই দেওয়া হয় না, অফলাইন হলে ব্যর্থই হবে
  event.respondWith(fetch(event.request));
});
