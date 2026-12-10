/* keeps the game for offline play; the network is always tried first so an update is picked up on the next visit */
const C = 'hwr-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => { if(e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { if(r && r.ok && new URL(e.request.url).origin === location.origin){ const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)).catch(() => {}); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
