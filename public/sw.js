/* Service Worker — تخزين كامل للتطبيق للعمل دون إنترنت دون المساس ببيانات المستخدم (المخزنة في localStorage) */
const VERSION = 'v1.0.0';
const CACHE = 'sci-calc-static-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of CORE) { try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* مورد غير ضروري */ } }
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('sci-calc-static-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
async function safePut(cache, req, res) { try { await cache.put(req, res); } catch (e) { /* مساحة التخزين ممتلئة: نتجاهل بأمان */ } }
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 3500);
        const res = await fetch(req, { signal: ctrl.signal }); clearTimeout(t);
        if (res && res.ok) { safePut(cache, './index.html', res.clone()); return res; }
        throw new Error('bad');
      } catch (e) {
        return (await cache.match('./index.html')) || (await cache.match('./')) || (await caches.match(req, { ignoreSearch: true })) || new Response('<meta charset="utf-8"><body dir="rtl" style="font-family:sans-serif;padding:2rem">التطبيق غير متوفر دون اتصال بعد. افتحه مرة واحدة متصلاً بالإنترنت.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const net = fetch(req).then((res) => { if (res && res.ok) safePut(cache, req, res.clone()); return res; }).catch(() => null);
    return cached || (await net) || new Response('', { status: 504 });
  })());
});
