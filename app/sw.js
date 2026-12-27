// Keeps the whole app on the device, so both games open without internet. build.js fills in VERSION and FILES (path: size).
const VERSION = '__VERSION__', FILES = __FILES__;
const OUTSIDE = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'], FONTS = '__FONTS__';
const tell = m => self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then(l => l.forEach(c => c.postMessage(m)));
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION), total = Object.values(FILES).reduce((a, b) => a + b); let got = 0, told = 0;
  const keep = async url => { // saves one file and reports real progress to the open page
    const r = await fetch(url, { cache: OUTSIDE.includes(url) ? 'default' : 'reload' }); if (!r.ok) throw Error(r.status + ' ' + url); const copy = r.clone().body.getReader();
    await Promise.all([c.put(url, r), (async () => { for (let p; !(p = await copy.read()).done;) { got += p.value.length; if (got / total - told > .02) tell({ saved: told = Math.min(1, got / total) }); } })()]);
  };
  try { // the games first, the big voice files after them, so a child who taps right away does not wait for the voice
    const all = Object.keys(FILES), voice = all.filter(f => f.endsWith('audio.js')); await Promise.all(all.filter(f => !voice.includes(f)).map(keep)); await Promise.all(voice.map(keep));
  } catch (err) { tell({ failed: true }); throw err; }
  try { // fonts are nice to have: the game still works without them
    const css = await fetch(FONTS), text = await css.clone().text(); await c.put(FONTS, css);
    await c.addAll([...new Set(text.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g))]);
  } catch { }
  tell({ saved: 1, done: true }); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('islands-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => await (await caches.open(VERSION)).match(e.request, { ignoreSearch: e.request.mode === 'navigate', ignoreVary: true }) || fetch(e.request))());
});
