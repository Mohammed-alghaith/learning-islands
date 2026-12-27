// Keeps the whole app on the device, so both games open without internet. build.js fills in VERSION and FILES.
const VERSION = '__VERSION__', FILES = __FILES__;
const OUTSIDE = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'], FONTS = '__FONTS__';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll([...FILES.map(f => new Request(f, { cache: 'reload' })), ...OUTSIDE]);
  try { // fonts are nice to have: the game still works without them
    const css = await fetch(FONTS), text = await css.clone().text(); await c.put(FONTS, css);
    await c.addAll([...new Set(text.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g))]);
  } catch { }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('islands-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => await (await caches.open(VERSION)).match(e.request, { ignoreSearch: e.request.mode === 'navigate', ignoreVary: true }) || fetch(e.request))());
});
