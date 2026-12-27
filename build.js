// Builds the public, installable app into site/. It leaves out the recorded Mac voice: Apple's licence does not allow sharing it publicly.
// Run: node build.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), out = path.join(__dirname, 'site');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), put = (f, d) => { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, d); };
const head = up => `<link rel="manifest" href="${up}/manifest.webmanifest">
<meta name="theme-color" content="#2fa8ee">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="جزر التعلّم">
<link rel="apple-touch-icon" href="${up}/icons/apple-touch-icon.png">
<link rel="icon" type="image/png" href="${up}/icons/icon-192.png">
<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('${up}/sw.js', { scope: '${up}/' });</script>`;
const swap = (s, a, b) => { if (!s.includes(a)) throw Error('missing in page: ' + a); return s.replace(a, b); };
const FONTS = read('app/index.html').match(/https:\/\/fonts\.googleapis\.com[^"]+/)[0];
for (const [dir, from, data] of [['letters', 'game', 'letters.js'], ['numbers', 'numbers', 'numbers.js']]) {
  let h = read(from + '/index.html');
  h = h.replace(/<meta name="claude:search"[^>]*>/, head('..')).replace(/https:\/\/fonts\.googleapis\.com[^"]+/, FONTS);
  h = swap(h, 'href="style.css"', 'href="../shared/style.css"'); h = swap(h, '<script src="audio.js"></script>\n', ''); h = swap(h, '<script src="names-audio.js"></script>\n', '');
  h = swap(h, 'src="names.js"', 'src="../shared/names.js"'); h = swap(h, 'src="game.js"', 'src="../shared/game.js"'); h = swap(h, '<script src="https://cdnjs', '<script crossorigin src="https://cdnjs');
  h = swap(h, '<div id="groups"></div>', '<div id="groups"></div>\n  <a id="hub" class="round" href="../" aria-label="كل الألعاب"><svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5M6 10v10h12V10"/></svg></a>');
  put(dir + '/index.html', h); put(dir + '/' + data, read(from + '/' + data));
}
for (const f of ['game.js', 'names.js', 'style.css']) put('shared/' + f, read('game/' + f));
put('index.html', swap(read('app/index.html'), '<!--pwa:.-->', head('.'))); put('manifest.webmanifest', read('app/manifest.webmanifest')); put('.nojekyll', '');
for (const d of ['icons', 'img']) for (const f of fs.readdirSync(path.join(__dirname, 'app', d))) put(`${d}/${f}`, fs.readFileSync(path.join(__dirname, 'app', d, f)));
const files = ['index.html', 'manifest.webmanifest', 'letters/index.html', 'letters/letters.js', 'numbers/index.html', 'numbers/numbers.js', 'shared/game.js', 'shared/names.js', 'shared/style.css', ...['icons', 'img'].flatMap(d => fs.readdirSync(path.join(out, d)).map(f => d + '/' + f))];
const v = crypto.createHash('sha1'); files.forEach(f => v.update(fs.readFileSync(path.join(out, f)))); v.update(read('app/sw.js'));
put('sw.js', read('app/sw.js').replace('__VERSION__', 'islands-' + v.digest('hex').slice(0, 10)).replace('__FONTS__', FONTS).replace('__FILES__', JSON.stringify(['./', 'letters/', 'numbers/', ...files.filter(f => !f.endsWith('index.html'))])));
const leak = require('child_process').spawnSync('grep', ['-rlE', 'NAME_CLIPS = |const CLIPS = |ناصر|/Users/', out], { encoding: 'utf8' }).stdout; if (leak) throw Error('should not be public: ' + leak);
console.log('site ready:', files.length, 'files');
