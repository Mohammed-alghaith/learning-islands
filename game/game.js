// Engine shared by Letter Island and Number Island. The page's own file (letters.js or numbers.js) gives GAME, ITEMS and LINES.
// A level = one group of 4 items in one stage: even levels match shapes on the first island;
// odd levels are played on the second one: matching pictures (letters) or counting (numbers).
const $ = id => document.getElementById(id), T = THREE, TAU = Math.PI * 2;
const COLORS = ['#ff5a4e', '#12a5d8', '#8a55e0', '#f08a00'];
const REWARDS = ['car', 'plane', 'truck', 'heli'], LEVELS = ITEMS.length / 4 * 2;
const FONT = '"Noto Naskh Arabic","Geeza Pro",Tahoma,sans-serif'; // schoolbook letter shapes with clearly separate dots
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.random() * a.length | 0];
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const angle = d => Math.atan2(Math.sin(d), Math.cos(d));
let seed = 7; const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }; // same island every visit

/* ---------- saved progress ---------- */
const bare = n => n.replace(/[\u064B-\u0652\u0670]/g, '').replace(/_/g, ' ');
const VOICE = {}, NOBODY = 'بطل'; // NOBODY: no child chosen yet
// one record per child: kids = { name: { level, done, girl } }
let saved = { mute: false, name: NOBODY, kids: {} };
try {
  const old = JSON.parse(localStorage.getItem(GAME.store) || '{}');
  if (old.kids) saved = { ...saved, ...old }; else if (old.done) { saved.mute = !!old.mute; saved.kids[saved.name = bare(NAMES.b[0])] = { level: old.level, done: old.done, girl: false }; } // first version had one child
} catch { }
const kid = () => saved.kids[saved.name] ||= { level: 0, done: [], girl: false };
const loose = n => bare(n).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ''); // forgiving search
const voiceName = () => { const g = kid().girl ? 'g' : 'b', i = NAMES[g].findIndex(n => loose(n) === loose(saved.name)); return i < 0 ? 'champ' : g + i; };
const sym = id => GAME.count && !saved.latin ? ITEMS[id][0].replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : ITEMS[id][0]; // ١٢٣ or 123
const save = () => { try { localStorage.setItem(GAME.store, JSON.stringify(saved)); } catch { } };

/* ---------- sound ---------- */
let ac, master, engine, voice, sayId = 0; const clips = {};
function wakeAudio() {
  if (!ac) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhone/iPad: play even with the silent switch on
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = saved.mute ? 0 : 1; master.connect(ac.destination);
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; f.frequency.value = 260; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(master); o.start(); engine = { o, g };
    let beat = 0; const tune = [0, 2, 4, 2, 3, 4, 2, -1, 1, 2, 3, 1, 2, 0, 0, -1], bass = [0, 0, 3, 3, 1, 1, 0, 0];
    const scale = [392, 440, 493.9, 587.3, 659.3];
    setInterval(() => {
      if (ac.state !== 'running') return;
      const n = tune[beat % 16]; if (n >= 0) tone(scale[n], .22, .022, 'triangle');
      if (beat % 2 === 0) tone(scale[bass[beat / 2 % 8]] / 4, .4, .04, 'sine');
      beat++;
    }, 330);
  }
  if (ac.state !== 'running') ac.resume();
}
function tone(freq, len = .15, vol = .12, type = 'sine', delay = 0, to = freq) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + len);
}
const sfx = {
  pop: () => { tone(300, .12, .2, 'sine', 0, 900); tone(900, .1, .1, 'triangle', .08); },
  get: () => [660, 880, 1320].forEach((f, i) => tone(f, .16, .1, 'triangle', i * .07)),
  put: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, .12, 'triangle', i * .09)),
  no: () => { tone(260, .18, .12, 'sine', 0, 200); tone(200, .22, .12, 'sine', .16, 160); },
  win: () => [523, 523, 523, 698, 880, 784, 1047].forEach((f, i) => tone(f, .3, .12, 'triangle', i * .13)),
  jump: () => tone(320, .2, .1, 'sine', 0, 720),
  horn: () => { tone(392, .32, .09, 'square'); tone(494, .32, .09, 'square'); },
};
const clip = name => clips[name] ||= new Promise((ok, no) => ac.decodeAudioData(Uint8Array.from(atob(VOICE[name]), c => c.charCodeAt(0)).buffer, ok, no)).catch(() => { delete clips[name]; return null; });
let voiceIn = false, voiceReady; // the recordings load behind the menu, so the first screen comes up quickly
function loadVoice() {
  let n = 0; const get = src => new Promise(ok => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = () => { bar(++n / VOICE_FILES.length, .4); ok(); }; document.body.append(s); });
  voiceReady = Promise.all(VOICE_FILES.map(get)).then(() => { Object.assign(VOICE, typeof CLIPS === 'undefined' ? {} : CLIPS, typeof NAME_CLIPS === 'undefined' ? {} : NAME_CLIPS); voiceIn = true; });
}
async function begin(n) { // start a level from the menu; a child needs the voice, so wait for it behind the loader
  wakeAudio(); if (!voiceIn) { bar(.1, 0); $('load').hidden = false; setTimeout(() => $('load').hidden || bar(.45, 6), 50); await Promise.race([voiceReady, new Promise(r => setTimeout(r, 15000))]); $('load').hidden = true; }
  startLevel(n);
}
async function speak(...names) { // plays clips one after another; a newer call interrupts
  if (!ac) return;
  const mine = ++sayId; try { voice?.stop(); } catch { }
  if (!voiceIn) { await voiceReady; if (mine !== sayId) return; }
  for (let n of names.filter(q => VOICE[q])) {
    if (kid().girl && VOICE[n + '_f']) n += '_f'; const b = await clip(n); if (mine !== sayId) return; if (!b) continue;
    await new Promise(done => { voice = ac.createBufferSource(); voice.buffer = b; voice.connect(master); voice.onended = done; voice.start(); });
    if (mine !== sayId) return;
  }
}

/* ---------- drawing helpers ---------- */
const mats = {}, mat = c => mats[c] ||= new T.MeshLambertMaterial({ color: c });
const mesh = (geo, c, x = 0, y = 0, z = 0, parent) => { const m = new T.Mesh(geo, typeof c === 'object' ? c : mat(c)); m.position.set(x, y, z); m.castShadow = true; parent?.add(m); return m; };
const ball = (r, c, x, y, z, p, sx = 1, sy = 1, sz = 1) => { const m = mesh(r < .4 ? DOT : SPHERE, c, x, y, z, p); m.scale.set(r * sx, r * sy, r * sz); return m; };
const SPHERE = new T.SphereGeometry(1, 16, 11), DOT = new T.SphereGeometry(1, 10, 7);
const tube = (r1, r2, h, c, x, y, z, p, n = 18) => mesh(new T.CylinderGeometry(r1, r2, h, n), c, x, y, z, p);
function box(w, h, d, c, x, y, z, p, r = .15) { // box with soft edges
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, e = .001;
  s.absarc(a, b, e, 0, TAU / 4); s.absarc(-a, b, e, TAU / 4, TAU / 2); s.absarc(-a, -b, e, TAU / 2, TAU * .75); s.absarc(a, -b, e, TAU * .75, TAU);
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r - e, bevelSegments: 4, curveSegments: 1 }); g.translate(0, 0, r - d / 2);
  return mesh(g, c, x, y, z, p);
}
function texture(draw, w = 256, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.direction = 'rtl'; g.textAlign = 'left'; draw(g, w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
function fit(g, text, cx, cy, w, h, max = 999, weight = 700) { // centre text by its real ink, as large as the box allows
  g.font = `${weight} 100px ${FONT}`; let m = g.measureText(text);
  const size = Math.min(max, 100 * Math.min(w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)));
  g.font = `${weight} ${size}px ${FONT}`; m = g.measureText(text);
  return [cx + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, m.width];
}
const letterTex = (ch, fg) => texture((g, s) => { const [x, y] = fit(g, ch, s / 2, s / 2, s * .84, s * .84, s * 1.4); g.fillStyle = fg; g.fillText(ch, x, y); });
function drawGrid(g, pic, n, x, y, w, h) { // n pictures in rows of five, so amounts are easy to see
  const cols = Math.min(5, n), rows = Math.ceil(n / 5), c = Math.min(w / cols, h / rows); g.fillStyle = '#000';
  for (let i = 0; i < n; i++) g.fillText(pic, ...fit(g, pic, x + (i % 5 - (cols - 1) / 2) * c, y + ((i / 5 | 0) - (rows - 1) / 2) * c, c * .84, c * .84).slice(0, 2));
}
const gridTex = (pic, n, back) => { const c = n > 1 ? 80 : 160, w = Math.min(5, n) * c, h = Math.ceil(n / 5) * c; return texture(g => { if (back) { g.fillStyle = '#17324d'; g.fillRect(0, 0, w, h); g.fillStyle = back; g.fillRect(7, 7, w - 14, h - 14); } drawGrid(g, pic, n, w / 2, h / 2, w * (back ? .93 : 1), h * (back ? .9 : 1)); }, w, h); };
function boardTex(id, mode, color) { // mode: shape | number | picture | word
  const ch = sym(id), l = ITEMS[id];
  return texture((g, s) => {
    g.fillStyle = '#fffdf5'; g.fillRect(0, 0, s, s);
    if (mode === 'shape') {
      const [x, y] = fit(g, ch, s / 2, s / 2, s * .7, s * .7, s, 500); g.lineJoin = 'round';
      g.lineWidth = 9; g.setLineDash([16, 13]); g.strokeStyle = color; g.strokeText(ch, x, y); g.fillStyle = '#e4e2da'; g.fillText(ch, x, y);
    } else if (mode === 'number') { const [x, y] = fit(g, ch, s / 2, s / 2, s * .74, s * .74, s * 1.100); g.fillStyle = color; g.fillText(ch, x, y); }
    else if (mode === 'picture') { g.fillStyle = '#000'; g.fillText(l[4], ...fit(g, l[4], s / 2, s / 2, s * .72, s * .72).slice(0, 2)); }
    else if (GAME.count) { const [x, y] = fit(g, ch, s / 2, s * .22, s * .6, s * .32, s * .5); g.fillStyle = color; g.fillText(ch, x, y); drawGrid(g, l[4], id + 1, s / 2, s * .69, s * .92, s * .54); }
    else {
      g.fillStyle = '#000'; g.fillText(l[4], ...fit(g, l[4], s / 2, s * .33, s * .5, s * .5).slice(0, 2));
      const [x, y, w] = fit(g, l[2], s / 2, s * .8, s * .84, s * .3, s * .32); g.fillStyle = '#17324d'; g.fillText(l[2], x, y);
      const first = g.measureText(l[0] + '\u200d').width; // same word again, clipped to its first letter, in colour
      g.beginPath(); g.rect(x + w - first, 0, first + 20, s); g.clip(); g.fillStyle = '#fffdf5'; g.fillRect(x + w - first, s * .62, first + 20, s * .38); g.fillStyle = color; g.fillText(l[2], x, y);
    }
  }, 512);
}
const FACE = new T.PlaneGeometry(1.15, 1.15);
function letterBlock(ch, color) {
  const b = new T.Group(); box(1.5, 1.5, 1.5, color, 0, 0, 0, b, .22);
  const m = new T.MeshBasicMaterial({ map: letterTex(ch, '#fff'), transparent: true });
  for (let i = 0; i < 4; i++) { const f = new T.Mesh(FACE, m); f.rotation.y = i * TAU / 4; f.position.set(Math.sin(f.rotation.y) * .76, 0, Math.cos(f.rotation.y) * .76); b.add(f); }
  const top = new T.Mesh(FACE, m); top.rotation.x = -TAU / 4; top.position.y = .76; b.add(top); return b;
}
const dropTree = o => { o.parent?.remove(o); o.traverse(m => { if (m.isMesh && m.geometry !== SPHERE && m.geometry !== DOT && m.geometry !== FACE) m.geometry.dispose(); m.material?.map?.dispose(); }); };

/* ---------- world: letter island, candy island, and the bridge between them ---------- */
let renderer, scene, camera, sun, seas = [], clouds = [], balloons = [], sheep = [], solids = [], hills = [];
const SPOTS = []; for (let i = 0; i < 7; i++) SPOTS.push([.5 + i * TAU / 7, 17]); for (let i = 0; i < 8; i++) SPOTS.push([(i + .5) * TAU / 8, 37]);
const spots = SPOTS.map(([a, r]) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r, r })); // measured from the island's centre
const ISLES = [{ x: 0, z: 0, bow: 18 }, { x: 190, z: 0, bow: -18 }], SKY = { x: 95, z: 0, r: 250 }; // bow: where the island's rainbow stands, 120 north
let isle = ISLES[0];
const BR = { a: 42, b: 148, h: 7 }; // bridge from x=a to x=b, h high in the middle
const deck = x => x > BR.a && x < BR.b ? BR.h * Math.sin((x - BR.a) / (BR.b - BR.a) * Math.PI) : 0;
const groundAt = (x, z) => Math.abs(z) < 4.200 ? deck(x) : 0;
const floorAt = (x, z) => hills.reduce((h, s) => { const d = Math.hypot(s.x - x, s.z - z) / s.r; return d < 1 ? Math.max(h, s.h * Math.sqrt(1 - d * d)) : h; }, Math.abs(z) < 8 && deck(x) ? deck(x) + 4 : 0);
function keepOnLand(p, half) { // islands plus bridge; anywhere else, go to the nearest allowed point
  let best, bd = 1e9; const x = clamp(p.x, BR.a, BR.b), z = clamp(p.z, -half, half);
  for (const s of ISLES) { const d = near(p, s), k = Math.min(1, 48 / (d || 1)), q = { x: s.x + (p.x - s.x) * k, z: s.z + (p.z - s.z) * k }; if (near(p, q) < bd) { bd = near(p, q); best = q; } }
  if (Math.hypot(p.x - x, p.z - z) < bd) best = { x, z }; p.x = best.x; p.z = best.z;
}
function bake(group) { // join all still scenery of a group into one mesh: one draw call instead of hundreds
  group.updateMatrixWorld(true); const P = [], N = [], C = [], I = [], v = new T.Vector3(), n3 = new T.Matrix3();
  group.traverse(m => {
    if (!m.isMesh) return; const { position: p, normal: n } = m.geometry.attributes, first = P.length / 3, c = m.material.color, ix = m.geometry.index; n3.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
    for (let i = 0; i < (ix ? ix.count : p.count); i++) I.push(first + (ix ? ix.getX(i) : i)); if (m.geometry !== SPHERE && m.geometry !== DOT) m.geometry.dispose();
  });
  const g = new T.BufferGeometry(); [['position', P], ['normal', N], ['color', C]].forEach(([k, a]) => g.setAttribute(k, new T.Float32BufferAttribute(a, 3))); g.setIndex(I);
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; scene.add(m);
}
// Heavy work is cut into pieces: draw what exists so far (which also prepares its shaders), move the bar, let the page breathe
const breath = v => { renderer?.render(scene, camera); bar(v); return new Promise(r => { const t = setTimeout(r, 150); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r); }); }); };
async function buildWorld() {
  renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.prepend(renderer.domElement);
  scene = new T.Scene(); scene.fog = new T.Fog('#c9efff', 110, 460); camera = new T.PerspectiveCamera(52, 1, .5, 900); camera.position.set(0, 7, 20); resize();
  scene.background = texture((g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#2fa8ee'); k.addColorStop(.55, '#c9efff'); k.addColorStop(1, '#fff3cf'); g.fillStyle = k; g.fillRect(0, 0, w, h); }, 16, 256);
  scene.add(new T.HemisphereLight('#ffffff', '#dcebc8', .62));
  sun = new T.DirectionalLight('#fff0cc', .5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const s = sun.shadow.camera; s.left = s.bottom = -26; s.right = s.top = 26; s.far = 110; sun.shadow.bias = -.002; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const water = flat(scene, 0, 800, '#19b4e6', -1.200); water.position.x = SKY.x; water.receiveShadow = false;
  await breath(.55); buildIsle(ISLES[0], 0); await breath(.65); buildIsle(ISLES[1], 1); await breath(.75); buildBridge(); buildGate(); await breath(.82);
  for (let i = 0; i < 26; i++) { const g = new T.Group(); g.position.set(rnd(-160, 350), rnd(30, 62), rnd(-230, 200)); scene.add(g); const m = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#8899aa' }); for (let j = 0; j < 4; j++) ball(rnd(2.500, 4.800), m, j * 3.600 - 5.400, rnd(-.4, .7), rnd(-1, 1), g, 1, .7, 1).castShadow = false; clouds.push(g); }
}
const flat = (parent, r1, r2, c, y, seg = 72) => { const m = new T.Mesh(r1 ? new T.RingGeometry(r1, r2, seg) : new T.CircleGeometry(r2, seg), mat(c)); m.rotation.x = -TAU / 4; m.position.y = y; m.receiveShadow = true; parent.add(m); return m; };
function buildIsle(o, k) {
  const kind = GAME.isles[k], candy = kind === 'candy', desert = kind === 'desert', snow = kind === 'snow', side = k ? -1 : 1, G = new T.Group(), live = new T.Group(); G.position.set(o.x, 0, o.z); live.position.copy(G.position); scene.add(live);
  const C = {
    green: { shallow: '#8be6f7', beach: '#ffe08a', ground: '#7ed348', road: '#5b6b84', edge: '#ffffff', dash: ['#ffd84a'], path: '#ffe3a3', ring: '#ff8f6b', bush: '#49b84c', hide: '#3da84a', hills: ['#8fdc7a', '#6fcb74'], petals: ['#ffffff', '#ffdf3f', '#ff7ab0', '#c08bff', '#ff8a4a'] },
    candy: { shallow: '#ffd3ec', beach: '#fff0d2', ground: '#ffb3d6', road: '#7d4a33', edge: '#fff6ea', dash: ['#ff7ab0', '#ffd84a', '#6fdcc0'], path: '#fff0d2', ring: '#6fdcc0', bush: '#a9c8ff', hide: '#8fb4ff', hills: ['#f7bfe0', '#cdbcff'], petals: ['#ffffff', '#ffe04a', '#6fdcc0', '#9a7bff', '#ff5a8a'] },
    desert: { shallow: '#8be6f7', beach: '#fff0c4', ground: '#f7c866', road: '#b9744a', edge: '#fff0cf', dash: ['#fff0cf'], path: '#fff0cf', ring: '#1fa7a0', bush: '#6dbb4c', hide: '#57a93f', hills: ['#f2bd62', '#e79f4e'], petals: ['#ff5a7a', '#ffffff', '#1fa7a0', '#ff8a3a', '#6dbb4c'] },
    snow: { shallow: '#d8f6ff', beach: '#cfe6f7', ground: '#eef6ff', road: '#79b2e0', edge: '#ffffff', dash: ['#ffffff'], path: '#c9dcf2', ring: '#4b8fe0', bush: '#a8d4f2', hide: '#93c6ec', hills: ['#f2f8ff', '#c4dcf2'], petals: ['#8cc8ff', '#ffffff', '#b9a8ff', '#7fe0e6', '#ffffff'] },
  }[kind]; o.hide = C.hide;
  const sea = flat(live, 50, 55, C.shallow, -1.080); flat(live, 50, 52, '#ffffff', -1); seas.push(sea);
  const land = (r1, r2, h, c, y) => tube(r1, r2, h, c, 0, y - h / 2, 0, G, 72); land(49.500, 52, 1, C.beach, -.2); land(43.500, 45, 1, C.ground, 0);
  flat(G, 24, 31, C.road, .03); flat(G, 24, 24.500, C.edge, .05); flat(G, 30.500, 31, C.edge, .05);
  const strip = (w, len, c, a, r, y) => { const m = mesh(new T.PlaneGeometry(w, len), c, Math.sin(a) * r, y, Math.cos(a) * r, G); m.rotation.set(-TAU / 4, 0, a); };
  for (let i = 0; i < 36; i++) { const a = i * TAU / 36, m = mesh(new T.PlaneGeometry(.35, 2.200), C.dash[i % C.dash.length], Math.sin(a) * 27.500, .06, Math.cos(a) * 27.500, G); m.rotation.set(-TAU / 4, 0, a + TAU / 4); }
  for (const a of [0, TAU / 4, -TAU / 4]) strip(5, 15, C.path, a, 17, .02); strip(8, 13, C.path, side * TAU / 4, 37, .02); // last one leads to the bridge
  flat(G, 0, 11, C.path, .04); flat(G, 9.800, 10.400, C.ring, .06); flat(G, 3.200, 3.700, C.ring, .06);

  // place scenery where it blocks no road, path, bridge, hiding spot or neighbour
  const mine = [], free = (x, z, r) => { const d = Math.hypot(x, z); return d > 12 + r && (d < 23 - r || d > 32 + r) && !(Math.abs(x) < 3.500 + r && z > 0 && d < 25) && !(Math.abs(z) < 3.500 + r && d < 25) && !(Math.abs(z) < 6 + r && x * side > 25) && spots.every(p => Math.hypot(p.x - x, p.z - z) > 2.800 + r) && mine.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r + .6); };
  const solid = (x, z, r) => { mine.push({ x, z, r }); solids.push({ x: x + o.x, z: z + o.z, r }); };
  const at = (x, z, turn = 0, p = G) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = turn; p.add(g); return g; };
  const scatter = (n, r, r1, r2, make) => { for (let i = 0, t = 0; i < n && t < 900; t++) { const a = rnd(0, TAU), d = rnd(r1, r2), x = Math.sin(a) * d, z = Math.cos(a) * d; if (!free(x, z, r)) continue; solid(x, z, r); make(x, z, i++); } };
  const sweets = ['#ff5a8a', '#ffd84a', '#5fd3c4', '#9a7bff', '#ff9d4a'];
  scatter(9, 2.300, 15, 40, (x, z, i) => { // houses, doors facing the camera side
    const g = at(x, z, rnd(-.4, .4)); box(3.600, 2.800, 3.200, candy ? '#cf8a4c' : desert ? ['#fbe6bd', '#f4cf9a', '#ffffff'][i % 3] : snow ? '#a9683d' : ['#ff8fb1', '#ffd65c', '#7cc8ff', '#ffa86b', '#b99cff'][i % 5], 0, 1.400, 0, g, .25);
    if (desert) { box(3.900, .4, 3.500, '#ffffff', 0, 2.900, 0, g, .12); ball(1.350, ['#1fa7a0', '#e8683f', '#3f7fd6'][i % 3], 0, 3.050, 0, g, 1, 1.050, 1); tube(.05, .09, .8, '#ffc928', 0, 4.750, 0, g, 6); ball(.17, '#ffc928', 0, 5.200, 0, g); }
    else { const roof = tube(.1, 3.200, 2.200, candy ? ['#ff8fc0', '#8fe6d2', '#fff6ea'][i % 3] : snow ? '#ffffff' : ['#e2453c', '#4a6fdc', '#2fa36b'][i % 3], 0, 3.800, 0, g, candy ? 20 : 4); roof.rotation.y = TAU / 8; }
    box(.9, 1.600, .2, candy ? '#ff5a8a' : '#8a4b2a', 0, .85, 1.620, g, .1); ball(.09, '#ffd84a', .28, .85, 1.750, g);
    for (const q of [-1.150, 1.150]) { box(.8, .8, .15, '#ffffff', q, 1.700, 1.620, g, .1); box(.6, .6, .16, '#9fe3ff', q, 1.700, 1.660, g, .08); }
    if (candy) { for (let j = 0; j < 9; j++) ball(.3, sweets[j % 5], Math.sin(j * TAU / 9) * 2.900, 2.850, Math.cos(j * TAU / 9) * 2.900, g); ball(.42, '#e8304a', 0, 5.050, 0, g); } else if (!desert) box(.5, 1.200, .5, '#ffffff', 1.050, 4.300, -.4, g, .1);
  });
  const greens = ['#3fae49', '#5cc04a', '#2f9a58', '#f78fb8'];
  const cone = (g, i) => { const w = mesh(new T.ConeGeometry(.85, 2.200, 14), '#e0a25a', 0, 1.100, 0, g); w.rotation.x = Math.PI; ball(1, sweets[i % 5], 0, 2.500, 0, g); ball(.8, ['#fff6ea', '#7d4a33', '#ff9ccb'][i % 3], 0, 3.500, 0, g); ball(.25, '#e8304a', 0, 4.350, 0, g); };
  const cane = (g, i) => { const c = ['#e8304a', '#2fb89a'][i % 2]; for (let j = 0; j < 7; j++) tube(.24, .24, .5, j % 2 ? '#ffffff' : c, 0, .25 + j * .5, 0, g, 10); for (let j = 0; j < 6; j++) { const a = Math.PI - (j + .5) * Math.PI / 5; const m = tube(.24, .24, .5, j % 2 ? c : '#ffffff', .7 + Math.cos(a) * .7, 3.500 + Math.sin(a) * .7, 0, g, 10); m.rotation.z = a; } };
  const palm = g => { for (let j = 0; j < 5; j++) tube(.2, .28, 1, j % 2 ? '#b07a45' : '#9a6236', j * j * .05, .5 + j * .9, 0, g, 8); for (let j = 0; j < 7; j++) { const f = ball(1, '#35a853', .8 + Math.sin(j * .9) * 1.100, 4.700, Math.cos(j * .9) * 1.100, g, 1.500, .1, .36); f.rotation.set(0, j * .9 - TAU / 4, -.35, 'YXZ'); } for (const [x, z] of [[.95, .25], [.65, -.2]]) ball(.22, '#6b3f1d', x, 4.450, z, g); };
  const cactus = g => { const c = '#3f9d4e'; tube(.42, .46, 2.600, c, 0, 1.300, 0, g, 12); ball(.42, c, 0, 2.600, 0, g); for (const [k, h] of [[-1, 1], [1, 1.500]]) { const a = tube(.22, .22, .8, c, k * .65, h, 0, g, 10); a.rotation.z = TAU / 4; ball(.22, c, k * 1.020, h, 0, g); tube(.22, .22, .8, c, k * 1.020, h + .4, 0, g, 10); ball(.22, c, k * 1.020, h + .8, 0, g); } ball(.22, '#ff5a8a', 0, 3.080, 0, g); };
  const pine = g => { tube(.22, .36, 1.800, '#8a5a36', 0, .9, 0, g, 9); for (let j = 0; j < 3; j++) { mesh(new T.ConeGeometry(1.550 - j * .38, 1.500, 14), '#2f8f6b', 0, 2 + j * .95, 0, g); mesh(new T.ConeGeometry((1.550 - j * .38) * .62, .95, 14), '#ffffff', 0, 2.320 + j * .95, 0, g); } };
  const snowman = g => { ball(.95, '#ffffff', 0, .8, 0, g); ball(.68, '#ffffff', 0, 2, 0, g); ball(.48, '#ffffff', 0, 2.900, 0, g); const n = mesh(new T.ConeGeometry(.09, .5, 8), '#ff8a2a', 0, 2.880, .65, g); n.rotation.x = TAU / 4; for (const k of [-1, 1]) ball(.06, '#17324d', k * .16, 3.020, .43, g); for (const y of [1.800, 2.150]) ball(.07, '#17324d', 0, y, .68, g); const w = mesh(new T.TorusGeometry(.44, .13, 8, 18), '#ff5a4e', 0, 2.500, 0, g); w.rotation.x = TAU / 4; tube(.5, .5, .08, '#17324d', 0, 3.280, 0, g); tube(.33, .33, .5, '#17324d', 0, 3.550, 0, g); };
  scatter(candy ? 30 : 34, .8, 13, 42.500, (x, z, i) => {
    if (desert || snow) { const g = at(x, z, snow ? rnd(-.5, .5) : rnd(0, TAU)); g.scale.setScalar(rnd(.85, 1.200)); (desert ? [palm, cactus, cactus] : [pine, pine, snowman])[i % 3](g); return; }
    if (candy) { // lollipops, ice creams, candy canes
      const g = at(x, z, rnd(-.6, .6)), c = sweets[i % 5]; g.scale.setScalar(rnd(.9, 1.250)); if (i % 3 === 1) return cone(g, i); if (i % 3 === 2) return cane(g, i);
      tube(.13, .13, 2.400, '#ffffff', 0, 1.200, 0, g, 9); const d = tube(1.350, 1.350, .45, c, 0, 3.400, 0, g, 26); d.rotation.x = TAU / 4; for (const f of [-1, 1]) for (const r of [.4, .85]) mesh(new T.TorusGeometry(r, .1, 6, 22), '#ffffff', 0, 3.400, f * .23, g); return;
    }
    const g = at(x, z, rnd(0, TAU)), c = greens[i % 4]; g.scale.setScalar(rnd(.85, 1.250)); tube(.22, .36, 1.800, '#9a6236', 0, .9, 0, g, 9);
    if (i % 3 === 1) for (let j = 0; j < 3; j++) mesh(new T.ConeGeometry(1.550 - j * .38, 1.700, 14), greens[i % 3], 0, 2.100 + j * .95, 0, g);
    else { ball(1.350, c, 0, 2.700, 0, g); ball(.95, c, .85, 2.300, .3, g); ball(.9, c, -.8, 2.400, -.2, g); if (i % 2) for (let j = 0; j < 6; j++) ball(.17, '#ff4136', Math.sin(j * 1.900) * 1.250, 2.300 + j % 3 * .5, Math.cos(j * 1.900) * 1.250, g); }
  });
  scatter(12, .8, 13, 42, (x, z, i) => {
    const g = at(x, z, rnd(0, TAU));
    if (candy) { if (i % 2) { const t = mesh(new T.TorusGeometry(.8, .42, 12, 22), '#d99a5b', 0, .42, 0, g); t.rotation.x = TAU / 4; const u = mesh(new T.TorusGeometry(.8, .4, 10, 22), sweets[i % 5], 0, .56, 0, g); u.rotation.x = TAU / 4; for (let j = 0; j < 9; j++) ball(.08, '#ffffff', Math.sin(j * .7) * .8, .97, Math.cos(j * .7) * .8, g); } else { tube(.85, .55, .9, sweets[(i + 2) % 5], 0, .45, 0, g); ball(.95, '#fff6ea', 0, 1.100, 0, g, 1, .6, 1); ball(.6, '#ff9ccb', 0, 1.550, 0, g, 1, .7, 1); ball(.2, '#e8304a', 0, 2.050, 0, g); } }
    else if (snow) for (let j = 0; j < 4; j++) { const m = mesh(new T.ConeGeometry(.38, 1.900 - j * .3, 5), ['#7fd0f5', '#a9e4ff', '#8fb8ff'][(i + j) % 3], Math.sin(j * 1.700) * .5, .75, Math.cos(j * 1.700) * .5, g); m.rotation.set(Math.cos(j * 1.700) * .3, 0, -Math.sin(j * 1.700) * .3); }
    else if (desert && i % 2 === 0) { ball(.75, '#c4633a', 0, .75, 0, g, 1, 1.050, 1); tube(.5, .36, .5, '#c4633a', 0, 1.600, 0, g); const w = mesh(new T.TorusGeometry(.75, .07, 6, 20), '#fff0cf', 0, .85, 0, g); w.rotation.x = TAU / 4; }
    else if (i % 2) { ball(.9, desert ? '#d79a5b' : '#aab4c0', 0, .3, 0, g, 1.100, .8, 1); ball(.5, '#c1cad4', .7, .2, .4, g); } else { tube(.28, .38, 1.100, '#fff3dc', 0, .55, 0, g); ball(1, '#ff4f5e', 0, 1.050, 0, g, 1, .7, 1); for (let j = 0; j < 5; j++) ball(.17, '#ffffff', Math.sin(j * 1.260) * .72, 1.550, Math.cos(j * 1.260) * .72, g); }
  });
  scatter(9, .9, 13, 42, (x, z) => bush(at(x, z), C.bush)); // ordinary bushes, nothing inside
  for (let i = 0; i < 13; i++) { // palms (or sweets) on the beach
    const a = i * TAU / 13 + rnd(-.1, .1), x = Math.sin(a) * 46.300, z = Math.cos(a) * 46.300; if (x * side > 0 && Math.abs(z) < 9) continue; const g = at(x, z, candy || snow ? rnd(-.5, .5) : rnd(0, TAU)); g.position.y = -.25; solid(x, z, .5);
    if (candy) { g.scale.setScalar(1.250); i % 2 ? cane(g, i) : cone(g, i); continue; }
    (snow ? i % 3 ? pine : snowman : palm)(g);
  }
  const dummy = new T.Object3D(), petals = new T.InstancedMesh(DOT, new T.MeshLambertMaterial({ color: '#ffffff' }), 260); petals.frustumCulled = false;
  for (let i = 0; i < 260;) { const a = rnd(0, TAU), d = rnd(12, 42.500); if (d > 23 && d < 32) continue; dummy.position.set(Math.sin(a) * d, .16, Math.cos(a) * d); dummy.scale.set(.2, .13, .2); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix); petals.setColorAt(i++, new T.Color(C.petals[i % 5])); }
  live.add(petals);
  // a rainbow to fly through, hills around, balloons and sheep
  ['#ff5a4e', '#ff9d2e', '#ffe04a', '#58cf5f', '#3aa8f0', '#9a68e8'].forEach((c, i) => { const m = new T.Mesh(new T.TorusGeometry(58 - i * 2, 1.050, 8, 60, TAU / 2), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .72, fog: false })); m.position.set(o.bow, -4, -120); live.add(m); });
  for (let i = 0; i < 8; i++) { if (i === (k ? 6 : 2)) continue; const a = i * TAU / 8 + .3, x = Math.sin(a) * 130, z = Math.cos(a) * 130; for (const [r, dx, dz, c] of [[20, 0, 0, C.hills[0]], [14, 17, 4, C.hills[1]]]) { const sy = rnd(.45, .9); ball(r, c, x + dx, -3, z + dz, G, 1, sy, 1); hills.push({ x: x + dx + o.x, z: z + dz + o.z, r: r + 3, h: r * sy + 2 }); } }
  for (let i = 0; i < 4; i++) { // hot-air balloons
    const a = i * TAU / 4 + .5, g = at(Math.sin(a) * 58, Math.cos(a) * 58, 0, live), c = COLORS[i]; ball(3.200, c, 0, 0, 0, g, 1, 1.150, 1); ball(3.250, '#ffffff', 0, 0, 0, g, .35, 1.150, 1.010); tube(1.200, .5, 1.600, c, 0, -3.600, 0, g); box(1.200, .9, 1.200, '#a86b3a', 0, -5.500, 0, g); for (const q of [-.5, .5]) tube(.04, .04, 1.500, '#6b3f1d', q, -4.600, 0, g, 5); balloons.push(g);
  }
  for (let i = 0; i < 5; i++) { // animals: sheep, cotton-candy sheep, camels or penguins
    const g = at(0, 0, 0, live), wool = candy ? sweets[i] : desert ? '#d9a35c' : '#ffffff', eyes = (x, y, z) => { for (const q of [-1, 1]) { ball(.09, '#ffffff', q * x, y, z, g); ball(.045, '#111111', q * x, y, z + .08, g); } };
    if (snow) { ball(.62, '#22304a', 0, .85, 0, g, 1, 1.350, .95); ball(.5, '#ffffff', 0, .8, .2, g, .95, 1.300, .9); ball(.42, '#22304a', 0, 1.800, 0, g); eyes(.16, 1.880, .36); const n = mesh(new T.ConeGeometry(.11, .32, 8), '#ff9d2e', 0, 1.740, .52, g); n.rotation.x = TAU / 4; for (const q of [-1, 1]) { ball(.2, '#ff9d2e', q * .25, .08, .25, g, 1, .4, 1.500); const w = ball(.4, '#22304a', q * .66, .95, 0, g, .25, 1.200, .6); w.rotation.z = q * .3; } }
    else {
      ball(.72, wool, 0, desert ? 1.500 : .95, 0, g, 1, .9, 1.250);
      if (desert) { ball(.42, wool, 0, 2.100, -.1, g, .9, 1.200, 1); const n = tube(.2, .28, 1.300, wool, 0, 2, 1.050, g, 9); n.rotation.x = .45; ball(.32, wool, 0, 2.650, 1.480, g, .9, .9, 1.350); eyes(.17, 2.780, 1.780); for (const q of [-1, 1]) for (const w of [-.5, .5]) tube(.1, .1, 1.200, '#c48d49', q * .35, .6, w, g, 7); }
      else { for (const [x, y, z] of [[.4, 1.300, .3], [-.4, 1.300, -.2], [0, 1.400, -.6], [.4, 1, -.5], [-.45, 1, .4]]) ball(.36, wool, x, y, z, g); ball(.36, '#4b4350', 0, 1.300, 1.050, g, 1, 1.150, 1); eyes(.15, 1.400, 1.360); for (const q of [-1, 1]) for (const w of [-.45, .45]) tube(.09, .09, .5, '#4b4350', q * .35, .25, w, g, 7); }
    }
    sheep.push({ g, a: i * 1.250 + .8, wait: rnd(0, 4), dir: 1 });
  }
  bake(G);
}
function buildBridge() {
  const G = new T.Group(), n = 72, len = BR.b - BR.a, mid = (BR.a + BR.b) / 2, hue = new T.Color();
  const beam = (x1, y1, x2, y2, z, r, c) => { const m = tube(r, r, Math.hypot(x2 - x1, y2 - y1) + .05, c, (x1 + x2) / 2, (y1 + y2) / 2, z, G, 7); m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - TAU / 4; };
  for (let i = 0; i < n; i++) { // rainbow planks
    const x = BR.a + (i + .5) * len / n, y = deck(x), tilt = Math.atan((deck(x + .5) - deck(x - .5))); hue.setHSL(i / n * 1.700 % 1, .85, .68);
    const p = mesh(new T.BoxGeometry(len / n * .98, .4, 8.200), '#' + hue.getHexString(), x, y - .2, 0, G); p.rotation.z = tilt;
    for (const z of [-4.100, 4.100]) { const x1 = x - len / n / 2, x2 = x + len / n / 2; beam(x1, deck(x1) + 1.250, x2, deck(x2 - .001) + 1.250, z, .13, '#ffffff'); if (i % 2) tube(.09, .09, 1.200, '#ffffff', x, y + .6, z, G, 7); if (i % 6 === 3) { tube(.1, .13, 3, '#ffffff', x, y + 1.500, z, G, 8); ball(.36, '#fff2a8', x, y + 3.200, z, G); } }
  }
  for (const z of [-3.300, 3.300]) { // white arches standing in the sea
    for (let a = 0; a < 4; a++) { const w = 23, c = mid + (a - 1.500) * w, r = w / 2 - .6, top = deck(c) - .9; for (let j = 0; j < 14; j++) { const t1 = j / 14 * Math.PI, t2 = (j + 1) / 14 * Math.PI, h = t => Math.min(-1.200 + Math.sin(t) * (top + 1.200), deck(c - Math.cos(t) * r) - .9); // never above the planks
      beam(c - Math.cos(t1) * r, h(t1), c - Math.cos(t2) * r, h(t2), z, .38, '#fff6ea'); } }
    for (let a = 0; a < 5; a++) { const x = mid + (a - 2) * 23, y = deck(x); box(1.300, y + 2.200, 1.300, '#fff6ea', x, y / 2 - 1.500, z, G, .2); }
  }
  for (const [x, c] of [[mid - 23, '#ff5a4e'], [mid + 23, '#8a55e0']]) { // two towers, cables with little flags
    const y = deck(x); for (const z of [-4.700, 4.700]) { tube(.45, .6, 15, c, x, y + 5, z, G, 14); ball(.8, '#ffc928', x, y + 12.900, z, G); } const arch = mesh(new T.TorusGeometry(4.700, .4, 10, 26, Math.PI), c, x, y + 8, 0, G); arch.rotation.y = TAU / 4;
  }
  const spans = [[BR.a + 1, 1.400, mid - 23, 19], [mid - 23, 19, mid + 23, 19], [mid + 23, 19, BR.b - 1, 1.400]].map(([x1, y1, x2, y2]) => [x1, y1 < 5 ? y1 : deck(x1) + 12.300, x2, y2 < 5 ? y2 : deck(x2) + 12.300]);
  for (const z of [-4.700, 4.700]) for (const [x1, y1, x2, y2] of spans) { const m = 16, at = t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * (y1 > 5 && y2 > 5 ? 6.500 : 2)]; for (let i = 0; i < m; i++) { const [a, b] = at(i / m), [c, d] = at((i + 1) / m); beam(a, b, c, d, z, .1, '#ffffff'); const f = mesh(new T.ConeGeometry(.42, .9, 3), ['#ff5a4e', '#ffc928', '#2fb85a', '#12a5d8', '#ff7ab0'][i % 5], (a + c) / 2, (b + d) / 2 - .5, z, G); f.rotation.x = Math.PI; f.scale.z = .3; } }
  for (const x of [43, 44.200, 45.400, 46.600, 47.800, 49]) for (const e of [x, BR.a + BR.b - x]) for (const z of [-4.400, 4.400]) solids.push({ x: e, z, r: .5 }); // railings
  bake(G);
}
function bush(g, c = '#49b84c') { for (const [x, y, z, r] of [[0, .7, 0, 1.050], [.85, .5, .1, .75], [-.85, .5, .2, .8], [.1, .5, .75, .75], [0, .5, -.7, .75]]) ball(r, c, x, y, z, g); for (let i = 0; i < 5; i++) ball(.13, '#ffd2ea', Math.sin(i * 1.300) * .95, 1.100 + i % 2 * .3, Math.cos(i * 1.300) * .9, g); return g; }
const COVERS = [
  g => bush(g, isle.hide),
  g => { box(2.100, 1.800, 2.100, '#ff6fa8', 0, .95, 0, g, .15); box(2.300, .5, 2.300, '#ff4f92', 0, 2, 0, g, .15); box(.4, 2.300, 2.350, '#ffe04a', 0, 1.150, 0, g, .05); box(2.350, 2.300, .4, '#ffe04a', 0, 1.150, 0, g, .05); for (const k of [-1, 1]) { const t = mesh(new T.TorusGeometry(.36, .13, 8, 18), '#ffe04a', k * .4, 2.550, 0, g); t.rotation.z = k * .5; } },
  g => { ball(1.150, '#fff4d8', 0, 1.300, 0, g, 1, 1.250, 1); for (let i = 0; i < 11; i++) { const y = -.75 + i * .15, r = Math.sqrt(1 - y * y), a = i * 2.400; ball(.27, COLORS[i % 4], Math.sin(a) * r * 1.040, 1.300 + y * 1.300, Math.cos(a) * r * 1.040, g); } },
];

/* ---------- child and vehicles ---------- */
let hero, limbs; const shirt = new T.MeshLambertMaterial({ color: '#ff5a4e' }), cap = new T.MeshLambertMaterial({ color: '#ffc928' });
const dress = () => { const g = kid().girl; limbs.tails.visible = g; shirt.color.set(g ? '#9a55e0' : '#ff5a4e'); cap.color.set(g ? '#ff7ab8' : '#ffc928'); };
function buildHero() {
  hero = new T.Group(); const skin = '#f2b88a', b = new T.Group(); hero.add(b); limbs = { b };
  ball(.46, shirt, 0, 1.020, 0, b, 1, 1.150, .85); ball(.45, '#2b63c9', 0, .72, 0, b, 1, .7, .88);
  const head = new T.Group(); head.position.y = 1.950; b.add(head); ball(.62, skin, 0, 0, 0, head);
  ball(.64, '#3b2417', 0, .1, -.1, head, 1.020, .95, .95); ball(.66, cap, 0, .24, -.04, head, 1.010, .72, 1.010); ball(.42, cap, 0, .2, .56, head, 1.050, .14, .8);
  for (const k of [-1, 1]) { ball(.12, '#ffffff', k * .22, .02, .54, head, 1, 1.250, .6); ball(.075, '#1c1410', k * .21, .02, .61, head, 1, 1.250, .6); ball(.1, '#ff9b8a', k * .36, -.16, .47, head, 1, .7, .5); ball(.13, skin, k * .61, -.05, 0, head); }
  limbs.tails = new T.Group(); head.add(limbs.tails); for (const k of [-1, 1]) { ball(.24, '#3b2417', k * .72, -.15, -.15, limbs.tails, .8, 1.500, .8); ball(.13, '#ffffff', k * .66, .16, -.12, limbs.tails); }
  const smile = mesh(new T.TorusGeometry(.15, .03, 6, 14, TAU / 2), '#8c2f2a', 0, -.15, .585, head); smile.rotation.z = TAU / 2;
  const limb = (x, y, len, c, tip, tr) => { const g = new T.Group(); g.position.set(x, y, 0); b.add(g); tube(.14, .13, len, c, 0, -len / 2, 0, g, 9); ball(tr, tip, 0, -len, tr * .3, g, 1, .8, 1.250); return g; };
  limbs.la = limb(-.46, 1.300, .6, shirt, skin, .15); limbs.ra = limb(.46, 1.300, .6, shirt, skin, .15);
  limbs.ll = limb(-.2, .62, .5, '#2b63c9', '#ffffff', .2); limbs.rl = limb(.2, .62, .5, '#2b63c9', '#ffffff', .2);
  scene.add(hero);
}
function wheels(g, list, r = .55, w = .45) { for (const [x, z] of list) { const k = new T.Group(); k.position.set(x, r, z); g.add(k); const t = tube(r, r, w, '#2b2f3a', 0, 0, 0, k); t.rotation.z = TAU / 4; const h = tube(r * .55, r * .55, w + .04, '#f3f5f8', 0, 0, 0, k, 6); h.rotation.z = TAU / 4; g.userData.wheels.push(k); } }
const lights = (g, x, y, z) => { for (const k of [-1, 1]) { ball(.24, '#fff7c2', k * x, y, z, g, 1, 1, .5); ball(.1, '#17324d', k * x, y, z + .1, g); } };
const VEHICLES = {
  car(g, c) {
    box(2.300, .8, 4.200, c, 0, .85, 0, g, .35); box(2.100, .5, 1.500, c, 0, 1.300, 1.050, g, .25); box(2.100, .55, .8, c, 0, 1.350, -1.500, g, .25);
    box(1.900, .7, .12, new T.MeshLambertMaterial({ color: '#c8f1ff', transparent: true, opacity: .65 }), 0, 1.750, .5, g, .05).rotation.x = -.35;
    box(.5, .06, 3.800, '#ffffff', 0, 1.560, .15, g, .03).visible = false; box(2.500, .14, .6, '#ffffff', 0, 2, -1.850, g, .06); for (const k of [-.8, .8]) box(.15, .5, .3, '#ffffff', k, 1.750, -1.800, g, .05);
    box(2.350, .25, .3, '#ffffff', 0, .65, 2.050, g, .1); lights(g, .75, 1.120, 2.050); wheels(g, [[-1.150, 1.350], [1.150, 1.350], [-1.150, -1.350], [1.150, -1.350]]); return { seat: [0, .75, -.45], fly: false };
  },
  truck(g) {
    const c = '#e8302a'; box(2.500, 1.200, 5.600, c, 0, 1.150, -.2, g, .25); box(2.400, .9, .3, c, 0, 2, .35, g, .1); box(2.520, .22, 5.500, '#ffffff', 0, 1.100, -.2, g, .1); box(2.300, 1.100, 2.700, c, 0, 2.100, -1.500, g, .2);
    box(2.200, .8, .12, new T.MeshLambertMaterial({ color: '#c8f1ff', transparent: true, opacity: .65 }), 0, 2.150, 2.300, g, .05); lights(g, .8, 1.150, 2.600);
    const l = new T.Group(); l.position.set(0, 2.950, -1.300); l.rotation.x = .12; g.add(l); for (const k of [-.4, .4]) box(.14, .14, 4.600, '#e9edf2', k, 0, 0, l, .04); for (let i = 0; i < 8; i++) box(.8, .1, .1, '#e9edf2', 0, 0, i * .58 - 2, l, .03);
    g.userData.siren = [ball(.24, '#2f7bff', -.8, 2.600, .35, g), ball(.24, '#ff3b30', .8, 2.600, .35, g)]; wheels(g, [[-1.200, 1.600], [1.200, 1.600], [-1.200, -1.800], [1.200, -1.800]], .62); return { seat: [0, 1.150, 1.250], fly: false };
  },
  plane(g, c) {
    ball(1, c, 0, 1.500, 0, g, 1, 1, 2.700); ball(.75, '#ffffff', 0, 1.500, 2.150, g, 1, 1, .7); box(8, .2, 1.600, '#ffffff', 0, 1.450, .4, g, .09); for (const k of [-1, 1]) box(1.400, .23, 1.650, c, k * 3.350, 1.450, .4, g, .1);
    box(3, .16, .9, '#ffffff', 0, 1.700, -2.350, g, .07); box(.18, 1.500, 1, c, 0, 2.300, -2.400, g, .08); box(1.200, .5, .1, new T.MeshLambertMaterial({ color: '#c8f1ff', transparent: true, opacity: .65 }), 0, 2.500, .95, g, .04).rotation.x = -.4;
    const p = new T.Group(); p.position.set(0, 1.500, 2.750); g.add(p); box(2.800, .28, .1, '#17324d', 0, 0, 0, p, .05); ball(.24, '#ffc928', 0, 0, .08, p); g.userData.prop = p; g.userData.axis = 'z';
    wheels(g, [[-.8, .7], [.8, .7]], .35, .25); return { seat: [0, 1.350, .05], fly: true };
  },
  heli(g, c) {
    ball(1.350, c, 0, 1.700, 0, g, 1, .9, 1.250); ball(1.200, new T.MeshLambertMaterial({ color: '#c8f1ff', transparent: true, opacity: .4 }), 0, 1.950, .75, g, .95, 1, 1); const t = tube(.22, .42, 3.400, c, 0, 1.900, -2.900, g); t.rotation.x = -TAU / 4; box(.14, 1.300, .8, '#ffffff', 0, 2.350, -4.500, g, .06);
    tube(.13, .13, .9, '#e9edf2', 0, 3.300, -.2, g, 8); const p = new T.Group(); p.position.set(0, 3.700, -.2); g.add(p); box(7, .1, .42, '#17324d', 0, 0, 0, p, .04); box(.42, .1, 7, '#17324d', 0, 0, 0, p, .04); ball(.25, '#ffc928', 0, .05, 0, p); g.userData.prop = p; g.userData.axis = 'y';
    for (const k of [-.85, .85]) { box(.16, .16, 3.200, '#e9edf2', k, .1, 0, g, .06); for (const z of [-.7, .7]) tube(.07, .07, .8, '#e9edf2', k, .5, z, g, 6); } return { seat: [0, .85, .55], fly: true };
  },
};

const PLATES = { car: [.98, -2.200], truck: [1.750, -3.060], plane: [.95, -2.900], heli: [.95, -1.720] }; // height and depth of the name plate at the back
function namePlate(g, kind) {
  const [y, z] = PLATES[kind], p = new T.Mesh(new T.PlaneGeometry(2, .62), new T.MeshBasicMaterial({ map: texture((c, w, h) => { c.fillStyle = '#17324d'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe04a'; c.fillRect(10, 10, w - 20, h - 20); c.fillStyle = '#17324d'; c.fillText(saved.name, ...fit(c, saved.name, w / 2, h / 2, w * .86, h * .66).slice(0, 2)); }, 512, 160) })); p.position.set(0, y, z); p.rotation.y = Math.PI; g.add(p);
}

/* ---------- confetti ---------- */
const BITS = 160, bits = []; let bitMesh, bitI = 0; const bitObj = new T.Object3D();
function buildBits() { bitMesh = new T.InstancedMesh(new T.PlaneGeometry(.32, .22), new T.MeshBasicMaterial({ side: T.DoubleSide }), BITS); bitMesh.frustumCulled = false; for (let i = 0; i < BITS; i++) { bits.push({ life: 0 }); bitObj.scale.setScalar(0); bitObj.updateMatrix(); bitMesh.setMatrixAt(i, bitObj.matrix); bitMesh.setColorAt(i, new T.Color(['#ff5a4e', '#ffc928', '#2fb85a', '#12a5d8', '#ff7ab0'][i % 5])); } scene.add(bitMesh); }
function burst(p, n = 26, up = 8) { if (calm) n = n / 4 | 0; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = Math.random() * 5; bits[bitI++ % BITS] = { life: 1.600, x: p.x, y: p.y + 1, z: p.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: up * (.5 + Math.random() * .7), r: Math.random() * 6 }; } }

/* ---------- counting stage: collect exactly this many and bring them to the basket ---------- */
let count = null;
function startCount() {
  const g = new T.Group(), z = -5.500; g.position.set(isle.x, 0, z); scene.add(g);
  tube(1.500, 1.750, .4, '#ffffff', 0, .2, 1.600, g, 28); tube(1.350, 1, 1.150, '#c98b4f', 0, .95, 1.600, g, 20); const rim = mesh(new T.TorusGeometry(1.350, .16, 8, 26), '#a86b3a', 0, 1.520, 1.600, g); rim.rotation.x = TAU / 4; tube(1.200, 1.200, .1, '#7a4a26', 0, 1.450, 1.600, g, 20);
  for (const k of [-1, 1]) tube(.12, .12, 3.400, '#9a6236', k * 1.300, 1.700, -.15, g, 8); box(3.900, 3.900, .3, '#ffc928', 0, 4.200, 0, g, .14);
  const face = new T.Mesh(new T.PlaneGeometry(3.400, 3.400), new T.MeshBasicMaterial({ map: boardTex(letters[0].id, 'number', letters[0].color) })); face.position.set(0, 4.200, .17); g.add(face);
  const pile = new T.Sprite(new T.SpriteMaterial({ transparent: true })); pile.visible = false; scene.add(pile);
  solids.push({ x: isle.x, z: z + 1.300, r: 1.500, stand: true }); count = { g, face, pile, x: isle.x, z: z + 1.600, items: [], got: 0, l: null, inside: false };
}
function nextCount(...intro) {
  const c = count; c.l = letters.find(l => l.st !== 'placed'); c.face.material.map.dispose(); c.face.material.map = boardTex(c.l.id, 'number', c.l.color); scatterItems(); show(); speak(...intro, 'collect', 'l' + c.l.id);
}
function clearItems() { const c = count; c.items.forEach(i => { scene.remove(i.s); i.s.material.dispose(); }); c.maps?.forEach(m => m.dispose()); c.items = []; c.got = 0; c.pile.visible = false; }
function scatterItems() { // a few too many, so the child has to know when to stop. Above ten, one tray holds ten.
  const c = count, n = c.l.id + 1, pic = ITEMS[c.l.id][4]; clearItems(); c.maps = [gridTex(pic, 1), gridTex(pic, 10, '#ffffff')];
  const values = n > 10 ? [10, ...Array(n - 10 + 3).fill(1)] : Array(n + 3).fill(1);
  for (const v of values) for (let t = 0; t < 400; t++) {
    const a = Math.random() * TAU, r = 9 + Math.random() * 21, x = isle.x + Math.sin(a) * r, z = Math.cos(a) * r, gap = t < 200 ? 4 : 2.600;
    if (Math.hypot(x - c.x, z - c.z) < 5 || near(me, { x, z }) < 3.500 || solids.some(s => near(s, { x, z }) < s.r + 1.500) || c.items.some(i => near(i, { x, z }) < gap)) continue;
    const s = new T.Sprite(new T.SpriteMaterial({ map: c.maps[v > 1 ? 1 : 0] })); s.scale.set(v > 1 ? 3.600 : 1.700, v > 1 ? 1.600 : 1.700, 1); s.position.set(x, 1.300, z); scene.add(s); c.items.push({ s, x, z, v }); break;
  }
}
function updateCount(dt) {
  const c = count; idleT += dt; if (!c.l || c.l.st === 'placed') return;
  for (const i of [...c.items]) {
    i.s.position.y = 1.300 + Math.sin(time * 3 + i.x) * .18; if (near(me, i) > (i.v > 1 ? 2 : 1.500)) continue;
    scene.remove(i.s); i.s.material.dispose(); c.items.splice(c.items.indexOf(i), 1); c.got += i.v; hintT = idleT = 0; sfx.get(); burst({ x: i.x, y: .6, z: i.z }, 8, 5); speak('l' + (c.got - 1));
    const rows = Math.ceil(c.got / 5); c.pile.material.map?.dispose(); c.pile.material.map = gridTex(ITEMS[c.l.id][4], c.got); c.pile.material.needsUpdate = true; c.size = [Math.min(5, c.got) * .62, rows * .62]; c.pile.scale.set(...c.size, 1); show();
  }
  c.pile.visible = c.got > 0; if (c.got) c.pile.position.set(me.x, me.y + 2.900 + c.size[1] / 2 + limbs.b.position.y, me.z);
  const d = near(me, c); if (d > 3.600) c.inside = false; if (d > 2.700 || c.inside || !c.got) return; c.inside = true;
  if (c.got < c.l.id + 1) { sfx.no(); speak('l' + (c.got - 1), 'more'); return; } // too few costs nothing
  if (c.got > c.l.id + 1) { if (!loseHeart()) { speak('toomany'); scatterItems(); show(); } return; }
  const l = c.l; l.st = 'placed'; clearItems(); c.face.material.map.dispose(); c.face.material.map = boardTex(l.id, 'word', l.color); burst({ x: c.x, y: 2, z: c.z }); sfx.put(); hintT = idleT = 0; show();
  const last = letters.every(q => q.st === 'placed'); speak('good' + (Math.random() * 3 | 0), ...(last || Math.random() < .5 ? [voiceName()] : []), 'l' + l.id);
  if (last) { state = 'gift'; show(); after(4.500, dropRide); } else after(3.800, () => nextCount());
}

/* ---------- hearts and the bridge gate ---------- */
const HEARTS = 5; let lives = HEARTS, gate, lockT = 0;
function loseHeart() { // true when that was the last one: the stage starts again
  lives--; sfx.no(); show(); $('lives').classList.remove('hit'); void $('lives').offsetWidth; $('lives').classList.add('hit'); if (lives > 0) return false;
  state = 'over'; show(); speak('lives'); after(4, () => startLevel(level)); return true;
}
const bridgeOpen = () => kid().done.includes(level - level % 2); // opens once this level's first stage is finished
function updateGate(dt) {
  const open = bridgeOpen(); gate.doors.forEach((d, i) => d.rotation.y += ((open ? (i ? -1 : 1) * 1.750 : 0) - d.rotation.y) * Math.min(1, 3 * dt)); gate.lock.visible = !open; gate.lock.position.y = 4.300 + Math.sin(time * 2.500) * .15;
  if (open || state === 'menu') return; if (Math.abs(me.z) < 4.400 && me.x > 44.800 && me.x < 150) me.x = 44.800;
  lockT -= dt; if (state === 'hunt' && lockT < 0 && Math.abs(me.z) < 5 && me.x > 42.500) { lockT = 7; sfx.no(); speak('locked'); }
}
function buildGate() {
  const live = new T.Group(); live.position.set(46, .35, 0); scene.add(live); gate = { doors: [], lock: null };
  for (const k of [-1, 1]) {
    tube(.35, .42, 4, '#ff5a4e', 0, 1.700, k * 4, live, 14); ball(.55, '#ffc928', 0, 3.950, k * 4, live); const d = new T.Group(); d.position.z = k * 4; live.add(d); gate.doors.push(d);
    for (let i = 0; i < 5; i++) box(.2, 2.300 + i * .2, .62, ['#ff5a4e', '#ff9d2e', '#ffd84a', '#58cf5f', '#3aa8f0'][i], 0, 1.250 + i * .1, -k * (.75 + i * .7), d, .09); for (const y of [.7, 1.800]) box(.26, .25, 3.500, '#ffffff', 0, y, -k * 2.100, d, .08);
  }
  gate.lock = new T.Sprite(new T.SpriteMaterial({ map: gridTex('🔒', 1) })); gate.lock.scale.setScalar(2.400); live.add(gate.lock);
}

/* ---------- game state ---------- */
let bowT = 0, state = 'menu', level = 0, time = 0, letters = [], stands = [], held = null, ride = null, bubbles = [], stars = 0, guide, beam, hintT = 0, idleT = 0, camYaw = Math.PI, lift = 0, tasks = [];
const me = { x: 0, y: 0, z: 5, yaw: 0, v: 0, vy: 0 }, look = new T.Vector3(0, 2, 0), input = { x: 0, y: 0, act: false }, keys = {};
const after = (s, fn) => tasks.push({ t: s, fn });
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function clearLevel() {
  if (count) { clearItems(); count.pile.material.map?.dispose(); scene.remove(count.pile); dropTree(count.g); count = null; }
  tasks = []; [...letters.flatMap(l => [l.block, l.cover]), ...stands.map(s => s.g), ...bubbles.map(b => b.s)].forEach(o => o && dropTree(o));
  if (ride) { scene.add(hero); hero.scale.setScalar(1); limbs.ll.visible = limbs.rl.visible = true; dropTree(ride.g); }
  solids = solids.filter(s => !s.stand); letters = []; stands = []; bubbles = []; held = ride = null; stars = 0; hintT = idleT = 0;
}
function startLevel(n) {
  const hello = state === 'menu'; clearLevel(); level = kid().level = n; save(); state = 'hunt'; lives = HEARTS; isle = ISLES[n % 2]; Object.assign(me, { x: isle.x, y: 0, z: 5, yaw: 0, v: 0, vy: 0 }); camYaw = Math.PI;
  const group = n >> 1, pictures = n % 2 === 1, ids = [0, 1, 2, 3].map(i => group * 4 + i), counting = pictures && GAME.count, order = pictures ? shuffle(ids) : ids;
  const where = shuffle(n < 2 ? spots.filter(s => s.r < 20) : spots).slice(0, 4).map(s => ({ x: s.x + isle.x, z: s.z + isle.z }));
  if (counting) { shuffle(ids).forEach(id => letters.push({ id, color: COLORS[id % 4], st: 'todo' })); startCount(); }
  else ids.forEach((id, i) => {
    const s = where[i], cover = new T.Group(), color = COLORS[i]; COVERS[(i + n) % 3](cover); cover.position.set(s.x, 0, s.z); scene.add(cover);
    const block = letterBlock(sym(id), color); block.position.set(s.x, 1.200, s.z); block.scale.setScalar(.01); block.visible = false; scene.add(block);
    letters.push({ id, color, block, cover, x: s.x, z: s.z, st: 'hidden', t: 0, wrong: 0 });
  });
  if (!counting) order.forEach((id, i) => { // first letter on the right, as Arabic reads
    const x = 6.600 - i * 4.400, z = -6 + Math.abs(x) * .22, g = new T.Group(), l = letters.find(q => q.id === id); g.position.set(x + isle.x, 0, z); g.rotation.y = -x * .035; scene.add(g);
    tube(1.200, 1.400, .5, pictures ? '#ffffff' : l.color, 0, .25, 1.100, g, 28).receiveShadow = true; for (const k of [-1, 1]) tube(.12, .12, 3, '#9a6236', k * 1.100, 1.500, -.15, g, 8);
    box(3.200, 3.200, .3, pictures ? '#ffc928' : l.color, 0, 3.400, 0, g, .14);
    const face = new T.Mesh(new T.PlaneGeometry(2.750, 2.750), new T.MeshBasicMaterial({ map: boardTex(id, pictures ? 'picture' : 'shape', l.color) })); face.position.set(0, 3.400, .17); g.add(face);
    stands.push({ id, g, face, x: x + isle.x, z: z + 1.100, done: false, inside: false }); solids.push({ x: x + isle.x, z: z + .8, r: 1.250, stand: true });
  });
  $('slots').innerHTML = letters.map(l => `<button style="--c:${l.color}" aria-label="${ITEMS[l.id][1]}">${sym(l.id)}</button>`).join('');
  [...$('slots').children].forEach((b, i) => b.onclick = () => speak('l' + letters[i].id)); show(); if (ac) letters.forEach(l => { clip('l' + l.id); clip('w' + l.id); });
  const intro = [...(hello ? ['hello', voiceName()] : []), ...(pictures ? ['candy'] : [])]; dress(); if (counting) nextCount(...intro); else speak(...intro, 'search');
}
const starText = () => GAME.count && !saved.latin ? String(stars).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : stars;
function show() {
  const menu = state === 'menu', riding = state === 'ride';
  $('menu').hidden = !menu; $('hud').hidden = menu; if (GAME.count) { $('digits').hidden = !menu; $('digits').textContent = saved.latin ? '١٢٣' : '123'; } $('mute').hidden = false; $('slots').hidden = riding || menu; $('stars').hidden = $('next').hidden = !riding; $('hint').hidden = state !== 'hunt'; $('next').classList.remove('go'); $('count').textContent = starText();
  letters.forEach((l, i) => { const c = $('slots').children[i]?.classList; c?.toggle('got', l.st === 'placed'); c?.toggle('held', l === held || (l === count?.l && l.st === 'todo')); });
  $('lives').hidden = !['hunt', 'over'].includes(state); $('lives').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < lives ? '' : 'gone'}"><path d="M12 20.500C5 15.500 2.500 12 2.500 8.500 2.500 5.500 4.700 3.500 7.300 3.500c2 0 3.700 1.200 4.700 3 1-1.800 2.700-3 4.700-3 2.600 0 4.800 2 4.800 5 0 3.500-2.500 7-9.500 12z"/></svg>`).join(''); $('lives').setAttribute('aria-label', `القلوب: ${lives}`);
  $('task').hidden = !(count?.l && state === 'hunt' && count.l.st === 'todo'); if (!$('task').hidden) { $('goal').textContent = sym(count.l.id); $('goal').style.color = count.l.color; $('have').innerHTML = `<i>${ITEMS[count.l.id][4]}</i>`.repeat(count.got); }
  const kind = !riding ? 'jump' : ride.fly ? 'up' : 'horn'; $('act').setAttribute('aria-label', { jump: 'اقفز', up: 'ارتفع', horn: 'بوق' }[kind]);
  $('act').innerHTML = kind === 'horn' ? '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l8 5V5l-8 5zM18.500 9a4 4 0 0 1 0 6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 20V5m-7 7 7-7 7 7"/></svg>';
  $('mute').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${saved.mute ? 'm16 9.500 5 5m0-5-5 5' : 'M15.500 9a4 4 0 0 1 0 6m2.500-9a8 8 0 0 1 0 12'}"/></svg>`;
}
function menu(title = GAME.title) {
  clearLevel(); state = 'menu'; isle = ISLES[0]; dress(); $('name').textContent = saved.name; Object.assign(me, { x: 0, y: 0, z: 9, yaw: 0, v: 0 }); $('title').textContent = title;
  const dot = n => kid().done.includes(n) ? '<b class="on"></b>' : n % 2 && !kid().done.includes(n - 1) ? '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' : '<b></b>';
  $('groups').innerHTML = Array.from({ length: LEVELS / 2 }, (_, g) => `<button class="${kid().level >> 1 === g ? 'cur' : ''}"><em>${[0, 1, 2, 3].map(i => `<i style="color:${COLORS[i]}">${sym(g * 4 + i)}</i>`).join('')}</em><span>${dot(g * 2)}${dot(g * 2 + 1)}</span></button>`).join('');
  [...$('groups').children].forEach((b, g) => b.onclick = () => begin(g * 2)); show();
}
function place(s, l) {
  l.st = 'placed'; s.done = true; held = null; scene.remove(l.block); s.g.add(l.block); l.block.position.set(0, 1.280, 1.100); l.block.rotation.set(0, 0, 0); l.block.scale.setScalar(1); l.t = 0; hintT = idleT = 0;
  s.face.material.map.dispose(); s.face.material.map = boardTex(l.id, 'word', l.color); burst({ x: s.x, y: 2, z: s.z }); sfx.put(); show();
  const last = letters.every(q => q.st === 'placed'); speak('good' + (Math.random() * 3 | 0), ...(last || Math.random() < .5 ? [voiceName()] : []), 'l' + l.id, 'w' + l.id);
  if (last) { state = 'gift'; show(); after(5, dropRide); }
}
function dropRide() {
  const kind = REWARDS[level % 4], g = new T.Group(); g.userData.wheels = []; const info = VEHICLES[kind](g, ['#ff5a4e', '#12a5d8', '#8a55e0', '#f08a00', '#2fb85a'][(level >> 1) % 5]); namePlate(g, kind);
  g.position.set(isle.x, 22, 4); scene.add(g); ride = { g, kind, ...info, vy: 0, landed: false }; if (!kid().done.includes(level)) kid().done.push(level); save();
  sfx.win(); speak('congrats', voiceName(), kind, ...(level % 2 ? [] : ['open'])); for (let i = 0; i < 4; i++) after(i * .35, () => burst({ x: isle.x + (Math.random() - .5) * 12, y: 3, z: (Math.random() - .5) * 8 }, 34, 11));
}
function board() {
  state = 'ride'; me.x = ride.g.position.x; me.z = ride.g.position.z; me.y = 0; me.yaw = 0; me.v = 0; ride.g.add(hero); hero.position.set(...ride.seat); hero.rotation.set(0, 0, 0); hero.scale.setScalar(.82); limbs.ll.visible = limbs.rl.visible = false; limbs.b.position.y = 0; limbs.la.rotation.set(-1.200, 0, 0); limbs.ra.rotation.set(-1.200, 0, 0);
  sfx.horn(); fillBubbles(); show();
}
function fillBubbles() { // letters already learned float along the way
  const pool = [...letters, ...letters, ...Array.from({ length: 2 }, () => pick(level > 1 ? ITEMS.slice(0, (level >> 1) * 4).map((_, id) => ({ id, color: '#2fb85a' })) : letters))];
  shuffle(pool).forEach((l, i) => {
    const a = i * TAU / 7 + .25, r = ride.fly ? 18 + (i * 13 % 30) : 27.500; let x = isle.x + Math.sin(a) * r, z = Math.cos(a) * r, y = ride.fly ? 7 : 1.700;
    if (i > 6 && ride.fly) { x = isle.x + isle.bow * [.5, 1, 1][i - 7]; z = [-75, -108, -134][i - 7]; y = [13, 20, 20][i - 7]; } // three lead through the rainbow
    else if (i > 6) { x = [66, 95, 124][i - 7]; z = 0; y = deck(x) + 1.700; } // three lead across the bridge
    const s = new T.Sprite(new T.SpriteMaterial({ map: texture((g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, w * .48, 0, TAU); g.fill(); g.fillStyle = l.color; g.beginPath(); g.arc(w / 2, w / 2, w * .42, 0, TAU); g.fill(); if (GAME.count) { g.fillStyle = '#ffe04a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * TAU / 10 - TAU / 4, q = w * (k % 2 ? .15 : .33); g.lineTo(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q); } g.fill(); return; } const ch = sym(l.id); const p = fit(g, ch, w / 2, w / 2, w * .5, w * .5, w * .7); g.fillStyle = '#fff'; g.fillText(ch, ...p.slice(0, 2)); }) }));
    s.scale.setScalar(ride.fly ? 4 : 2.800); s.position.set(x, y, z); s.userData.y = y; scene.add(s); bubbles.push({ s, id: l.id });
  });
}
function action() { if (state === 'ride') { if (!ride.fly) sfx.horn(); } else if (me.y <= groundAt(me.x, me.z) + .01 && state !== 'menu') { me.vy = 9; sfx.jump(); } }

/* ---------- one step of the game ---------- */
function step(dt) {
  time += dt; for (const t of [...tasks]) if ((t.t -= dt) <= 0) { tasks.splice(tasks.indexOf(t), 1); t.fn(); }
  let ix = input.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), iy = input.y + (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  let mag = Math.min(1, Math.hypot(ix, iy)); if (state === 'menu' || state === 'over') mag = 0;
  const dir = Math.atan2(Math.sin(camYaw) * iy - Math.cos(camYaw) * ix, Math.cos(camYaw) * iy + Math.sin(camYaw) * ix), riding = state === 'ride';
  if (riding) {
    const off = mag > .15 ? angle(dir - me.yaw) : 0; me.yaw += clamp(off, -2.300 * dt, 2.300 * dt);
    const top = (ride.fly ? 22 : 15) * (Math.abs(off) > .6 ? .45 : 1), // slow in sharp turns, or the child circles a bubble forever
      want = ride.fly ? 8 + mag * Math.max(0, top - 8) : mag * top; me.v += clamp(want - me.v, -16 * dt, 11 * dt);
    if (ride.fly) { // hold the button to climb; otherwise settle at the height of the next letter
      const goalB = bubbles.filter(b => near(me, b.s.position) < 70).sort((a, b) => near(me, a.s.position) - near(me, b.s.position))[0], low = floorAt(me.x, me.z), up = input.act || keys.Space;
      me.y = clamp(me.y + (up ? 11 : clamp((goalB?.s.userData.y ?? 8) - 1.500 - me.y, -4, 6)) * dt, 0, 66); if (me.y < low) me.y += (low - me.y) * Math.min(1, 5 * dt);
    }
  } else { if (mag > .15) me.yaw += angle(dir - me.yaw) * Math.min(1, 12 * dt); me.v = mag > .15 ? mag * 8.500 : 0; me.vy -= 24 * dt; me.y += me.vy * dt; }
  me.x += Math.sin(me.yaw) * me.v * dt; me.z += Math.cos(me.yaw) * me.v * dt;
  if (!(riding && ride.fly && me.y > 5)) for (const s of solids) { const d = near(me, s), r = s.r + (riding ? 1.300 : .5); if (d < r && d > .001) { me.x = s.x + (me.x - s.x) / d * r; me.z = s.z + (me.z - s.z) / d * r; } }
  if (riding && ride.fly) { const d = near(me, SKY); if (d > SKY.r) { me.x = SKY.x + (me.x - SKY.x) * SKY.r / d; me.z = SKY.z + (me.z - SKY.z) * SKY.r / d; } }
  else { keepOnLand(me, riding ? 2.600 : 3.500); const h = groundAt(me.x, me.z); if (riding) me.y = h; else if (me.y <= h || (me.vy <= 0 && me.y < h + .35)) { me.y = h; me.vy = 0; } }

  updateGate(dt);
  if (level % 2 === 0 && state !== 'menu' && !ride?.fly && near(me, ISLES[1]) < 14) { startLevel(level + 1); burst(me, 40, 10); return; } // crossed the bridge: the second stage begins

  if (riding) {
    const g = ride.g, turn = mag > .15 ? clamp(angle(dir - me.yaw), -1, 1) : 0; g.position.set(me.x, me.y + (ride.fly ? Math.sin(time * 2) * .12 : 0), me.z); g.rotation.order = 'YXZ'; g.rotation.y = me.yaw; if (!ride.fly) g.rotation.x = -Math.atan((groundAt(me.x + Math.sin(me.yaw), me.z + Math.cos(me.yaw)) - me.y));
    g.rotation.z += ((ride.fly ? -turn * .45 : turn * .05) - g.rotation.z) * Math.min(1, 5 * dt); g.userData.wheels.forEach(w => w.rotation.x += me.v * dt * 1.600);
    if (ride.fly && (bowT -= dt) < 0) for (const o of ISLES) if (Math.abs(me.z + 120) < 3 && Math.hypot(me.x - o.x - o.bow, me.y + 4) < 60) { bowT = 6; sfx.win(); speak('rainbow'); for (let i = 0; i < 5; i++) after(i * .12, () => burst({ x: me.x, y: me.y, z: me.z }, 30, 9)); }
    if (g.userData.siren) g.userData.siren.forEach((b, i) => b.scale.setScalar(Math.sin(time * 9 + i * Math.PI) > 0 ? .34 : .2));
    for (const b of [...bubbles]) { b.s.position.y = b.s.userData.y + Math.sin(time * 2 + b.s.position.x) * .25; if (b.s.position.distanceTo(g.position) < (ride.fly ? 4.800 : 3.300)) { burst(b.s.position, 14, 6); dropTree(b.s); bubbles.splice(bubbles.indexOf(b), 1); stars++; $('count').textContent = starText(); sfx.get(); speak('l' + (GAME.count ? stars - 1 : b.id)); if (!bubbles.length) { sfx.win(); after(1.500, () => { fillBubbles(); $('next').classList.add('go'); }); } } }
  } else {
    hero.position.set(me.x, me.y, me.z); hero.rotation.y = me.yaw; const sw = me.v ? Math.sin(time * 13) * .9 : 0; limbs.ll.rotation.x = sw; limbs.rl.rotation.x = -sw; limbs.b.position.y = me.v ? Math.abs(Math.sin(time * 13)) * .12 : Math.sin(time * 2.500) * .025;
    if (held) { limbs.la.rotation.set(Math.PI, 0, .25); limbs.ra.rotation.set(Math.PI, 0, -.25); } else if (state === 'menu') { limbs.la.rotation.set(0, 0, -.2); limbs.ra.rotation.set(0, 0, 2.500 + Math.sin(time * 7) * .35); } else { limbs.la.rotation.set(-sw, 0, -.2); limbs.ra.rotation.set(sw, 0, .2); }
  }
  if (ride && !ride.landed) { ride.vy -= 26 * dt; const p = ride.g.position; p.y += ride.vy * dt; if (p.y < 0) { p.y = 0; ride.vy *= -.42; tone(90, .2, .25, 'sine', 0, 50); burst(p, 16, 5); if (Math.abs(ride.vy) < 2) ride.landed = true; } }
  if (state === 'gift' && ride?.landed) { ride.g.rotation.y = Math.sin(time * 3) * .06; if (near(me, ride.g.position) < 3.400) board(); }
  if (ride?.g.userData.prop) ride.g.userData.prop.rotation[ride.g.userData.axis] += dt * 22;
  if (state === 'hunt' || state === 'gift') (count ? updateCount : updateLetters)(dt);
  updateGuide(dt);

  if (engine) { const g = riding ? .02 + me.v * .002 : 0, f = (ride?.fly ? 75 : 48) + me.v * 4; engine.g.gain.setTargetAtTime(g, ac.currentTime, .1); engine.o.frequency.setTargetAtTime(f, ac.currentTime, .1); }
  scenery(dt); moveCamera(dt);
}
function updateLetters(dt) {
  idleT += dt;
  for (const l of letters) {
    l.t += dt; const b = l.block;
    if (l.st === 'hidden') { // a wiggle every few seconds gives the place away
      const w = (time + l.id * 1.300) % 3.500; l.cover.rotation.z = w < .7 ? Math.sin(w * 27) * .09 : 0;
      if (near(me, l) < 3.600) { l.st = 'open'; l.t = 0; b.visible = true; sfx.pop(); burst({ x: l.x, y: 1, z: l.z }, 22, 7); }
    } else if (l.st === 'open') {
      const k = Math.min(1, l.t / .45); if (l.cover) { l.cover.scale.setScalar(Math.max(.01, 1 - k)); if (k === 1) { dropTree(l.cover); l.cover = null; } }
      b.scale.setScalar(k * (1 + Math.sin(k * Math.PI) * .35)); b.position.y = 1.300 + Math.sin(time * 3) * .2; b.rotation.y = Math.sin(time * 1.500) * .6;
      if (k === 1 && !held && near(me, l) < 2) { l.st = 'held'; held = l; l.tip = 0; hintT = idleT = 0; sfx.get(); show(); speak('l' + l.id, level % 2 ? 'picture' : 'place'); }
    } else if (l.st === 'held') { b.position.set(me.x, me.y + 3.700 + limbs.b.position.y, me.z); b.rotation.y = 0; b.scale.setScalar(.95); }
    else if (l.st === 'placed') b.position.y = 1.280 + Math.max(0, Math.sin(Math.min(l.t * 5, Math.PI))) * .8;
  }
  const s = stands.reduce((a, q) => near(me, q) < near(me, a) ? q : a);
  for (const q of stands) if (q !== s || near(me, q) > 3) q.inside = false;
  if (near(me, s) < 2.300 && !s.inside) {
    s.inside = true;
    if (held && !s.done) { if (s.id === held.id) place(s, held); else if (near(me, s) > 1.800) s.inside = false; else { s.shake = .5; held.wrong++; if (held.wrong > 1) hintT = 8; if (loseHeart()) return; const id = held.id; speak('again', 'l' + id, ...(level % 2 && saidWord(s) || [])); } }
    else if (!held) speak((level % 2 || s.done ? 'w' : 'l') + s.id);
  }
  for (const q of stands) { q.shake = Math.max(0, (q.shake || 0) - dt); q.g.rotation.z = Math.sin(q.shake * 40) * q.shake * .12; }
}
const saidWord = s => ['w' + s.id]; // names the picture that was tried, so the child hears its first sound
function updateGuide(dt) {
  hintT = Math.max(0, hintT - dt); let to = null, strong = hintT > 0;
  if (count && state === 'hunt') { const l = count.l; if (l?.st === 'todo' && (strong || idleT > 25)) { to = count.got > l.id ? count : [...count.items].filter(i => count.got + i.v <= l.id + 1).sort((a, b) => near(me, a) - near(me, b))[0]; strong = true; } }
  else if (state === 'gift' && ride?.landed) { to = ride.g.position; strong = true; }
  else if (state === 'hunt' && held) { if (strong) to = stands.find(s => s.id === held.id); else if (near(me, isle) > 13) to = isle; }
  else if (state === 'hunt' && (strong || idleT > 25)) { to = letters.filter(l => l.st === 'hidden' || l.st === 'open').sort((a, b) => near(me, a) - near(me, b))[0]; strong = true; }
  else if (state === 'ride' && bubbles.length) { const b = bubbles.map(q => q.s.position).sort((p, q) => near(me, p) - near(me, q))[0]; if (near(me, b) > (ride.fly ? 40 : 30)) to = b; }
  guide.visible = !!to && near(me, to) > 3; beam.visible = !!to && strong; if (!to) return;
  const a = Math.atan2(to.x - me.x, to.z - me.z), r = (state === 'ride' ? 5 : 2.100) + Math.sin(time * 6) * .25; guide.position.set(me.x + Math.sin(a) * r, me.y + (state === 'ride' ? 3.500 : .5), me.z + Math.cos(a) * r); guide.rotation.y = a; beam.position.set(to.x, 9, to.z); beam.material.opacity = .32 + Math.sin(time * 5) * .1;
}
function scenery(dt) {
  seas.forEach(q => q.scale.setScalar(1 + Math.sin(time * .9) * .015)); clouds.forEach(c => { c.position.x += dt * 1.200; if (c.position.x > 350) c.position.x = -160; }); balloons.forEach((b, i) => { b.position.y = 15 + i % 4 * 2 + Math.sin(time * .5 + i) * 1.500; b.rotation.y += dt * .1; });
  for (const s of sheep) { s.wait -= dt; if (s.wait < 0) { s.wait = 2 + Math.random() * 5; s.dir = pick([-1, 0, 1]); } s.a += s.dir * dt * .025; s.g.position.set(Math.sin(s.a) * 33.500, s.dir ? Math.abs(Math.sin(time * 7)) * .18 : 0, Math.cos(s.a) * 33.500); if (s.dir) s.g.rotation.y = s.a + s.dir * TAU / 4; }
  bits.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt; b.vy -= 13 * dt; b.x += b.vx * dt; b.y = Math.max(.1, b.y + b.vy * dt); b.z += b.vz * dt; b.r += dt * 8; bitObj.position.set(b.x, b.y, b.z); bitObj.rotation.set(b.r, b.r * .7, 0); bitObj.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 2) : 0); bitObj.updateMatrix(); bitMesh.setMatrixAt(i, bitObj.matrix); }); bitMesh.instanceMatrix.needsUpdate = true;
  const sy = state === 'ride' && ride.fly ? 0 : me.y; sun.target.position.set(me.x, sy, me.z); sun.position.set(me.x + 18, sy + 34, me.z + 16);
}
const goal = new T.Vector3(), aim = new T.Vector3();
function moveCamera(dt) {
  const tall = camera.aspect < .8 ? 1.450 : 1, riding = state === 'ride', k = 1 - Math.exp(-(riding ? 5 : 4) * dt), base = riding ? me.y : groundAt(me.x, me.z);
  if (state === 'menu') { goal.set(Math.sin(time * .12) * 5, 5.500 * tall, 5 + 13 * tall); aim.set(0, 3.200, 0); }
  else {
    if (riding) camYaw += angle(me.yaw - camYaw) * Math.min(1, 1.900 * dt); const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    // rise above scenery that would hide the child
    const far = (riding ? 11 : 12) * tall, blocked = !(riding && ride.fly) && solids.some(s => { const dx = s.x - me.x, dz = s.z - me.z, b = -(dx * fx + dz * fz); return b > .5 && b < far + 2 && Math.abs(dx * fz - dz * fx) < s.r + 1.600; });
    lift += ((blocked ? 1 : 0) - lift) * Math.min(1, 3 * dt); const back = far * (1 - lift * .4), high = ((riding ? 5 : 6.300) + lift * 7) * tall;
    let dodge = 0; if (!riding && Math.abs(me.z) < 5) for (const x of [72, 118]) { const d = me.x - x; if (Math.abs(d) < 8) dodge = (d < 0 ? -1 : 1) * Math.min(7, (8 - Math.abs(d)) * 3); } // look past the bridge towers
    goal.set(me.x + dodge - fx * back, base + high, me.z - fz * back); aim.set(me.x + fx * 3.500, base + 2.300, me.z + fz * 3.500);
  }
  camera.position.lerp(goal, k); look.lerp(aim, k); camera.lookAt(look);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 62 : 52; camera.updateProjectionMatrix(); }

/* ---------- controls ---------- */
function controls() {
  const c = renderer.domElement, st = $('stick'), knob = st.firstElementChild; let id = null, ox, oy;
  c.addEventListener('pointerdown', e => { wakeAudio(); if (id !== null || state === 'menu') return; id = e.pointerId; ox = e.clientX; oy = e.clientY; try { c.setPointerCapture(id); } catch { } st.style.left = ox + 'px'; st.style.top = oy + 'px'; knob.style.transform = ''; st.hidden = false; });
  c.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const d = Math.hypot(x, y), k = d > 52 ? 52 / d : 1; x *= k; y *= k; input.x = x / 52; input.y = -y / 52; knob.style.transform = `translate(${x}px,${y}px)`; });
  const end = e => { if (e.pointerId !== id) return; id = null; input.x = input.y = 0; st.hidden = true; }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => c.addEventListener(n, end));
  const act = $('act'); act.addEventListener('pointerdown', e => { e.preventDefault(); wakeAudio(); input.act = true; action(); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => act.addEventListener(n, () => input.act = false));
  addEventListener('keydown', e => { if (state === 'menu') return; if (/^(Arrow|Space)/.test(e.code)) { e.preventDefault(); if (document.activeElement !== document.body) document.activeElement.blur(); } if (!e.repeat && e.code === 'Space') action(); keys[e.code] = true; }); addEventListener('keyup', e => keys[e.code] = false);
  const release = () => { for (const k in keys) keys[k] = false; input.x = input.y = 0; input.act = false; id = null; st.hidden = true; }; addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); ac?.suspend(); } else ac?.resume(); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', resize);
  $('play').onclick = () => begin(kid().level); $('home').onclick = () => { release(); speak(); menu(); };
  $('hint').onclick = () => { hintT = 7; sfx.get(); if (held) speak('l' + held.id); else if (count?.l) speak('collect', 'l' + count.l.id); };
  if (GAME.count) $('digits').onclick = () => { saved.latin = !saved.latin; save(); menu(); };
  $('mute').onclick = () => { wakeAudio(); saved.mute = !saved.mute; save(); master.gain.value = saved.mute ? 0 : 1; show(); };
  $('next').onclick = () => { release(); if (level + 1 < LEVELS) startLevel(level + 1); else { kid().level = 0; save(); menu(`${kid().girl ? 'أنتِ بطلة' : 'أنت بطل'} يا ${saved.name}!`); speak('congrats', voiceName(), 'finish'); sfx.win(); for (let i = 0; i < 6; i++) after(i * .5, () => burst({ x: (Math.random() - .5) * 12, y: 3, z: 4 }, 34, 11)); } };
}

/* ---------- who is playing ---------- */
function picker() {
  const box = $('who'), find = $('find'); let girl = kid().girl;
  const choose = (name, g) => { wakeAudio(); saved.name = name; kid().girl = g; save(); box.close(); menu(); speak('hello', voiceName()); };
  const draw = () => {
    const g = girl ? 'g' : 'b', typed = find.value.replace(/\s+/g, ' ').trim(), all = NAMES[g].map(bare), played = Object.keys(saved.kids).filter(n => n !== NOBODY && saved.kids[n].girl === girl);
    let list = [...played, ...all.filter(n => !played.some(p => loose(p) === loose(n)))].filter(n => loose(n).includes(loose(typed))); if (typed && !list.some(n => loose(n) === loose(typed))) list = [typed, ...list]; // a name we have no recording for still works
    $('boys').setAttribute('aria-pressed', !girl); $('girls').setAttribute('aria-pressed', girl);
    $('names').replaceChildren(...list.map(n => { const b = document.createElement('button'); b.textContent = n; b.className = n === saved.name ? 'cur' : played.includes(n) ? 'played' : ''; b.onclick = () => choose(n, girl); return b; }));
  };
  $('player').onclick = () => { girl = kid().girl; find.value = ''; draw(); box.showModal(); $('names').scrollTop = 0; }; $('closeWho').onclick = () => box.close();
  $('boys').onclick = () => { girl = false; draw(); }; $('girls').onclick = () => { girl = true; draw(); }; find.oninput = draw;
}

/* ---------- start ---------- */
let last = 0; function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; if (dt > 0) step(dt); renderer.render(scene, camera); }
(async () => {
  try {
    bar(.5); await Promise.race([fontCss.then(() => Promise.all([500, 700].map(w => document.fonts.load(`${w} 60px "Noto Naskh Arabic"`, 'أبت')))), new Promise(r => setTimeout(r, 4000))]).catch(() => { });
    await buildWorld(); buildHero(); buildBits(); await breath(.88);
    guide = new T.Group(); const tip = mesh(new T.ConeGeometry(.5, .9, 4), new T.MeshBasicMaterial({ color: '#ff3d7f' }), 0, 0, .3, guide); tip.rotation.x = TAU / 4; box(.32, .3, .8, new T.MeshBasicMaterial({ color: '#ff3d7f' }), 0, 0, -.4, guide, .08); scene.add(guide);
    beam = new T.Mesh(new T.CylinderGeometry(1.300, 1.300, 18, 24, 1, true), new T.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false })); scene.add(beam);
    const warm = new T.Group(), sign = new T.Sprite(new T.SpriteMaterial({ map: letterTex('أ', '#fff') })); warm.add(letterBlock('أ', '#ff5a4e'), sign); warm.position.set(0, 4, 8); warm.userData.wheels = []; VEHICLES.heli(warm, '#ff5a4e'); scene.add(warm); // first letter and first ride appear without a hitch
    await breath(.94); dropTree(warm); controls(); picker();
    const boot = d => { if (d?.playing) startLevel(d.level); else menu(); }; const hot = window.claude?.hot; hot?.snapshot?.(() => ({ playing: state !== 'menu', level })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
    if (!letters.length && state === 'menu' && !$('groups').children.length) menu();
    step(.001); await breath(1); $('load').hidden = true; loadVoice();
    if (!Object.keys(saved.kids).some(n => n !== NOBODY) && state === 'menu') $('player').click(); // first visit: ask who is playing
    requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('load').hidden = false; failed('تعذّر تشغيل اللعبة على هذا الجهاز. جرّب متصفحًا آخر.'); }
})();
