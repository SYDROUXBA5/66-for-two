/* the app opens without a connection: newest files when online, the saved copy when not */
const N = 'sixtysix-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sixtysix-') && x !== N).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(rest|auth)\/v1\//.test(u.pathname)) return;
  const net = () => fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(N).then(x => x.put(e.request, c)); } return r; });
  e.respondWith(u.pathname.includes('/img/') ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error()))); });
