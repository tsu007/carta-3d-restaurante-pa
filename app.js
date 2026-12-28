// Carta 3D sobre un QR. Una sola página: cámara + seguimiento (track.js) + platos (dishes.js) + datos (menu.json).
import * as T from './v/three.module.min.js';
import { Scanner, pose } from './track.js';
import { build, setRelief, hasPhoto, shadow, makeLid } from './dishes.js';

/* Restaurantes que reconoce la página. Para añadir otro: su patrón de QR y su menu.json. */
const RESTAURANTS = [{ id: 'palestina', match: /palestina/i, menu: 'menu.json' }];

const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TX = {
  h1: ['La carta, en 3D sobre tu mesa', 'The menu, in 3D on your table'], lead: ['Abre la cámara y apunta al código QR de la mesa. Los platos aparecen encima.', 'Open the camera and point it at the QR code on the table. The dishes appear on top of it.'],
  openT: ['Abrir la cámara', 'Open the camera'], view: ['Ver sin cámara', 'View without a camera'], close: ['Salir', 'Exit'], all: ['Ver toda la carta', 'See the full menu'], reset: ['Centrar', 'Centre'],
  aim: ['Apunta al código QR', 'Point at the QR code'], far: ['Acércate un poco más al código QR', 'Move a little closer to the QR code'], wifi: ['Ese es el QR del wifi. Apunta al de la carta', 'That is the Wi-Fi code. Point at the menu code'], other: ['Este QR no es de Restaurante Palestina', 'This code is not from Restaurante Palestina'],
  lost: ['Vuelve a apuntar al QR para dejar el plato en la mesa', 'Point at the QR again to put the dish back on the table'], turn: ['Arrastra para girar. Pellizca para ampliar', 'Drag to turn. Pinch to zoom'],
  no: ['No se ha podido usar la cámara aquí. Si acabas de dar permiso, pulsa otra vez. Si no, abre esta página en Safari o Chrome.', 'The camera could not be used here. If you just allowed it, tap again. Otherwise open this page in Safari or Chrome.'], none: ['Este dispositivo no tiene cámara disponible. Puedes ver la carta sin ella.', 'No camera was found on this device. You can still view the menu without it.'],
  ill: ['Modelo ilustrativo', 'Illustrative model'], cov: ['Sin vista 3D todavía', 'No 3D view yet'], sign: ['Vista 3D en preparación', '3D view in progress'], less: ['Pantalla completa', 'Full screen'], more: ['Mostrar los detalles', 'Show details'], menu: ['La carta', 'The menu'], back: ['Volver al 3D', 'Back to 3D'], ask: ['Si tienes alguna alergia o intolerancia, consulta siempre a nuestro personal antes de pedir. Pan extra 0,50 €.', 'If you have any allergy or intolerance, always speak to our staff before ordering. Extra bread €0.50.']
};
const AL = { gluten: ['Gluten', 'Gluten'], crustaceos: ['Crustáceos', 'Crustaceans'], huevos: ['Huevos', 'Eggs'], pescado: ['Pescado', 'Fish'], cacahuetes: ['Cacahuetes', 'Peanuts'], soja: ['Soja', 'Soya'], lacteos: ['Lácteos', 'Milk'], apio: ['Apio', 'Celery'], frutos: ['Frutos de cáscara', 'Tree nuts'], sesamo: ['Sésamo', 'Sesame'], sulfitos: ['Sulfitos', 'Sulphites'], moluscos: ['Moluscos', 'Molluscs'], altramuces: ['Altramuces', 'Lupin'], mostaza: ['Mostaza', 'Mustard'] };
let lang = 0; try { lang = +localStorage.getItem('carta-lang') || 0; } catch (_) {}
const t = k => TX[k][lang], eur = p => lang ? '€' + p.toFixed(2) : p.toFixed(2).replace('.', ',') + ' €';
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

/* ---------- escena ---------- */
const R = new T.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setClearColor(0, 0);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .05, 80);
scene.add(new T.HemisphereLight('#fff6e6', '#b98a6a', 1.75)); const sun = new T.DirectionalLight('#fff0d6', 1.6); sun.position.set(-3, 6, 3); scene.add(sun);
{ // reflejos para latón y vidrio
  const e = new T.Scene(); e.background = new T.Color('#6b4a34'); const b = (c, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.material.color.multiplyScalar(3); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  b('#fff4dc', 0, 5, 0, 5, 3); b('#ffdca0', -5, 2, 2, 2, 4); b('#ffffff', 5, 2, -2, 2, 4); b('#2a120c', 0, -4, 0, 9, 9); const g = new T.PMREMGenerator(R); scene.environment = g.fromScene(e, .03).texture; g.dispose();
}
const root = new T.Group(), stage = new T.Group(), dishes = new T.Group(); root.add(stage); scene.add(root);

/* bandeja bordada (tatreez) */
const STAR = (() => { const g = []; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const a = Math.max(Math.abs(x), Math.abs(y)), b = Math.min(Math.abs(x), Math.abs(y)); if (b >= 1 && b <= 4 && a - b >= 1 && a - b <= 4) g.push([x, y, 0]); else if (!a) g.push([x, y, 1]); } return g; })();
function trayTexture() {
  const c = document.createElement('canvas'), S = c.width = c.height = 1024, g = c.getContext('2d'); g.fillStyle = '#7c1420'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.lineCap = 'round';
  const X = (x, y, s, col) => { g.strokeStyle = col; g.lineWidth = s * .34; g.beginPath(); g.moveTo(x - s * .34, y - s * .34); g.lineTo(x + s * .34, y + s * .34); g.moveTo(x + s * .34, y - s * .34); g.lineTo(x - s * .34, y + s * .34); g.stroke(); };
  for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * 2 * Math.PI); g.translate(0, -428); STAR.forEach(p => X(p[0] * 6.4, p[1] * 6.4, 6.4, p[2] ? '#fff1d8' : i % 2 ? '#fbe6bd' : '#eebb55')); g.restore(); }
  for (let i = 0; i < 16; i++) { g.save(); g.rotate((i + .5) / 16 * 2 * Math.PI); g.translate(0, -428); for (let y = -7; y <= 7; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) === 2 - Math.abs(y) % 3 || (!x && y % 3 === 0)) X(x * 6.4, y * 6.4, 6.4, '#3f8a4c'); g.restore(); }
  [[492, 150], [360, 110]].forEach(([r, n]) => { for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 2 * Math.PI; X(r * Math.cos(a), r * Math.sin(a), 7, i % 4 < 2 ? '#fbe6bd' : '#1d5a34'); } });
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; return x;
}
const tray = new T.Group(); {
  const top = new T.Mesh(new T.CircleGeometry(1.44, 96), new T.MeshStandardMaterial({ map: trayTexture(), roughness: .9, envMapIntensity: .3 })); top.rotation.x = -Math.PI / 2; top.position.y = .075;
  const br = new T.MeshStandardMaterial({ color: '#d9a648', metalness: 1, roughness: .26 }), edge = new T.Mesh(new T.LatheGeometry([[1.3, 0], [1.46, 0], [1.52, .05], [1.53, .13], [1.5, .145], [1.47, .13], [1.44, .072]].map(a => new T.Vector2(...a)), 120), br);
  tray.add(shadow(2.05, .55), top, edge); const s = shadow(1.12, .5); s.position.y = .079; tray.add(s); stage.add(tray, dishes);
}
/* tablero con la lista de la categoría */
const board = new T.Group(); let bMesh, bRows = [];
function drawBoard() {
  const C = cats[ci], W = 1024, rh = C.items.length > 10 ? 66 : 80, H = 190 + C.items.length * rh + 46, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#f3e4c4'; g.fillRect(0, 0, W, H); const gr = g.createRadialGradient(W / 2, H / 2, H * .2, W / 2, H / 2, Math.max(W, H) * .75); gr.addColorStop(0, '#fff6df00'); gr.addColorStop(1, '#b98a4a77'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#12441b'; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36); g.strokeStyle = '#c9962b'; g.lineWidth = 4; g.strokeRect(34, 34, W - 68, H - 68);
  g.fillStyle = '#12441b'; let fs = 88; do g.font = `${fs}px Rakkas, serif`; while (g.measureText(C.t[lang]).width > W - 140 && (fs -= 4) > 30); g.textBaseline = 'middle'; g.fillText(C.t[lang], 70, 104); bRows = [];
  C.items.forEach((it, i) => {
    const y = 176 + i * rh, on = i === ii; if (on) { g.fillStyle = '#9c1c1c'; g.fillRect(50, y, W - 100, rh); } bRows.push([1 - y / H, 1 - (y + rh) / H]);
    let f = Math.min(44, rh * .6), n = it.n[lang]; g.textAlign = 'left'; g.fillStyle = on ? '#fff6e0' : '#2a1710'; do g.font = `700 ${f}px "Alegreya Sans", sans-serif`; while (g.measureText(n).width > W - 320 && (f -= 2) > 20); g.fillText(n, 70, y + rh / 2 + 2);
    g.textAlign = 'right'; g.fillStyle = on ? '#fff' : '#9c1c1c'; g.font = '800 44px "Alegreya Sans", sans-serif'; g.fillText(eur(it.p), W - 70, y + rh / 2 + 2); g.textAlign = 'left';
  });
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; x.minFilter = T.LinearMipmapLinearFilter;
  if (bMesh) { bMesh.material.map.dispose(); bMesh.geometry.dispose(); board.clear(); } const h = Math.min(2.05, 2.5 * H / W), w = h * W / H; bMesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: x })); bMesh.position.y = h / 2;
  const wood = new T.MeshStandardMaterial({ color: '#5a2c14', roughness: .6 }), bk = new T.Mesh(new T.BoxGeometry(w + .1, h + .1, .06), wood); bk.position.set(0, h / 2, -.035); board.add(bk, bMesh); board.userData.h = h;
}
board.position.set(0, .82, -1.38); board.rotation.x = -.2; stage.add(board);

/* ---------- datos y navegación ---------- */
/* cartel delante de los platos que aún no tienen vista 3D */
const no3d = m => /cloche/.test(m), signs = []; function sign() {
  if (!signs[lang]) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#fff6e0'; g.fillRect(0, 0, 1024, 300); g.strokeStyle = '#d3131f'; g.lineWidth = 22; g.strokeRect(11, 11, 1002, 278); g.textBaseline = 'middle';
    g.lineWidth = 16; g.beginPath(); g.arc(150, 150, 84, 0, 7); g.moveTo(150 - 59, 150 + 59); g.lineTo(150 + 59, 150 - 59); g.stroke(); g.fillStyle = '#2a1710'; g.textAlign = 'center'; g.font = '800 76px "Alegreya Sans", sans-serif'; g.fillText('3D', 150, 154);
    g.textAlign = 'left'; g.fillStyle = '#b20f1a'; g.font = '92px Rakkas, serif'; g.fillText(t('cov').replace(/ todavía| yet/, ''), 276, 106); g.fillStyle = '#2a1710'; let f = 62; do g.font = `700 ${f}px "Alegreya Sans", sans-serif`; while (g.measureText(t('sign')).width > 700 && (f -= 2)); g.fillText(t('sign').replace(/^Vista 3D e|^3D view i/, m => m.slice(-1).toUpperCase()), 276, 206);
    const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const w = 1.5, h = w * 300 / 1024, o = new T.Group(), p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: x })), b = new T.Mesh(new T.BoxGeometry(w, h, .04), new T.MeshStandardMaterial({ color: '#8e0d16', roughness: .5 })); p.position.z = .022; o.add(p, b); o.position.set(0, .31, 1.12); o.rotation.x = -.42; signs[lang] = o;
  } return signs[lang];
}
/* tapa que se abre */
const lids = {}; let lid = null, lidT = 0, lidDir = 1;
let cats = [], ci = 0, ii = 0, token = 0, main = null, side = [null, null], pop = 0;
const items = () => cats[ci].items, cur = () => items()[ii], wrap = k => (k + items().length) % items().length;
async function show(c, i, dir = 0) {
  ci = c; ii = i; const my = ++token; paint(); drawBoard();
  const N = items().length, ms = [cur().m, N > 2 ? items()[wrap(i - 1)].m : null, N > 1 ? items()[wrap(i + 1)].m : null], G = await Promise.all(ms.map(m => m && build(m))); if (my !== token) return;
  dishes.clear(); lid = null; main = new T.Group(); main.add(G[0]); main.position.y = .08; main.userData = { s: /^g:/.test(ms[0]) ? .8 : /^t:/.test(ms[0]) ? .95 : 1, dir }; dishes.add(main); if (no3d(ms[0])) dishes.add(sign()); else if (!calm) { const k = /^taj/i.test(cur().n[0]) ? 'tajine' : 'cloche'; lid = lids[k] ||= makeLid(k === 'tajine'); lid.userData.fit(G[0]); lid.userData.fade(1); lidT = 0; lidDir = dir || 1; dishes.add(lid); } pop = calm ? 1 : 0; side = [null, null];
  [1, 2].forEach(k => { if (!G[k]) return; const w = new T.Group(); w.add(G[k], shadow(1.1, .5)); w.userData = { s: .34, go: k === 1 ? -1 : 1 }; w.position.set(k === 1 ? -1.32 : 1.32, .5, -.98); w.scale.setScalar(.34); dishes.add(w); side[k - 1] = w; });
  const C2 = (c + 1) % cats.length; build(cats[C2].items[0].m); // precarga
}
const step = d => { spin = 0; let c = ci, i = ii + d; if (i < 0) { c = (c + cats.length - 1) % cats.length; i = cats[c].items.length - 1; } else if (i >= items().length) { c = (c + 1) % cats.length; i = 0; } show(c, i, d); };
function paint() {
  const it = cur(); $('name').textContent = it.n[lang]; $('price').textContent = eur(it.p); $('mName').textContent = it.n[lang]; $('mPrice').textContent = eur(it.p); $('more').setAttribute('aria-label', `${it.n[lang]}, ${eur(it.p)}. ${t('more')}`);
  const nt = it.d ? it.d[lang] : cats[ci].note ? cats[ci].note[lang] : '', cap = s => s && s[0].toUpperCase() + s.slice(1); $('desc').textContent = cap(nt); $('desc').hidden = !nt;
  const a = $('al'); a.replaceChildren(...it.a.map(k => { const s = el('span'), im = el('img'); im.src = `i/${k}.webp`; im.alt = ''; s.append(im, AL[k][lang]); return s; })); if (!hasPhoto(it.m)) a.append(el('span', no3d(it.m) ? 'no3' : '', t(no3d(it.m) ? 'cov' : 'ill')));
  [...$('cats').children].forEach((b, k) => { b.setAttribute('aria-pressed', k === ci); if (k === ci) { const p = $('cats'); p.scrollTo({ left: b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); } });
}
function texts() {
  document.documentElement.lang = lang ? 'en' : 'es'; ['h1', 'lead', 'openT', 'view', 'close', 'all'].forEach(k => { $(k).textContent = t(k); }); $('reset').setAttribute('aria-label', t('reset')); $('reset').title = t('reset'); $('lessT').textContent = t('less');
  $('lang').textContent = lang ? 'Español' : 'English'; $('lang').setAttribute('aria-label', lang ? 'Cambiar a español' : 'Change to English'); ['prev', 'prev2'].forEach(k => $(k).setAttribute('aria-label', lang ? 'Previous dish' : 'Plato anterior')); ['next', 'next2'].forEach(k => $(k).setAttribute('aria-label', lang ? 'Next dish' : 'Plato siguiente'));
  $('cats').replaceChildren(...cats.map((c, k) => { const b = el('button', '', c.t[lang]); b.onclick = () => { spin = 0; show(k, 0, 1); }; return b; }));
}
/* pantalla completa: el panel se reduce a una barra y se abre con un toque */
let full = false; function setFull(on, focus) { full = on; $('dock').classList.toggle('min', on); if (focus) $(on ? 'more' : 'less').focus({ preventScroll: true }); if (!on) paint(); }
function sheet(on) {
  const s = $('sheet'); s.hidden = !on; if (!on) return $('all').focus({ preventScroll: true }); const h = el('header'), x = el('button', '', t('back')); x.onclick = () => sheet(false); h.append(el('h2', '', t('menu')), x);
  s.replaceChildren(h, ...cats.map((c, k) => { const q = el('section'); q.append(el('h3', '', c.t[lang])); if (c.note) q.append(el('div', '', c.note[lang])); c.items.forEach((it, i) => { const b = el('button', 'it'); b.append(el('b', '', it.n[lang]), el('em', '', eur(it.p))); if (it.d) b.append(el('small', '', it.d[lang])); if (it.a.length) b.append(el('small', '', it.a.map(z => AL[z][lang]).join(', '))); if (no3d(it.m)) b.append(el('small', 'no3s', t('cov'))); b.onclick = () => { sheet(false); show(k, i, 1); }; q.append(b); }); return q; }));
  const f = el('section'); f.append(el('p', 'foot', t('ask'))); s.append(f); s.scrollTop = 0; x.focus({ preventScroll: true });
}

/* ---------- gestos ---------- */
let sway = 0, spin = 0, vx = 0, pitch = 0, zoom = 1, yaw = 0, idle = 0; const P = new Map(); let moved = 0, pd = 0;
const gl = $('gl'), ray = new T.Raycaster();
gl.addEventListener('pointerdown', e => { gl.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; pd = 0; });
gl.addEventListener('pointermove', e => {
  const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); idle = 0;
  if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoom = Math.min(3, Math.max(.45, zoom * d / pd)); pd = d; moved = 99; return; }
  moved += Math.abs(dx) + Math.abs(dy); vx = dx * .009; spin += vx; pitch = Math.max(-.5, Math.min(.75, pitch + dy * .005));
});
const up = e => {
  if (!P.delete(e.pointerId)) return; pd = 0; if (moved > 8 || mode === 'poster' || e.type === 'pointercancel') return;
  ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
  for (const s of side) if (s && ray.intersectObject(s, true).length) return step(s.userData.go);
  const h = bMesh && ray.intersectObject(bMesh)[0]; if (h) { const k = bRows.findIndex(r => h.uv.y <= r[0] && h.uv.y > r[1]); if (k >= 0 && k !== ii) show(ci, k, k > ii ? 1 : -1); }
};
gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);
gl.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.min(3, Math.max(.45, zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
addEventListener('keydown', e => { if (mode === 'poster') return; if (!$('sheet').hidden) { if (e.key === 'Escape') sheet(false); return; } if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });

/* ---------- cámara y anclaje ---------- */
let mode = 'poster', sc = null, stream = null, lock = 0, seen = 0, first = false, tgt = null, prevN = null, hintT = 0, wake = null;
const hint = (k, ms = 0) => { clearTimeout(hintT); $('hint').hidden = !k; if (k) { $('hint').textContent = t(k); if (ms) hintT = setTimeout(() => { $('hint').hidden = true; }, ms); } };
const FOC = .82; // focal típica del objetivo principal, en lados largos del vídeo
const Mx = new T.Matrix4(), qA = new T.Quaternion(), vA = new T.Vector3(), sA = new T.Vector3(1, 1, 1);
function found(r) {
  if (mode !== 'ar') return; if (!r) return;
  const site = RESTAURANTS.find(x => x.match.test(r.text)); if (!site) { if (!first) hint(/^WIFI:/i.test(r.text) ? 'wifi' : 'other', 2600); return false; }
  const S = pose(r.c, FOC * Math.max(r.W, r.H), r.W / 2, r.H / 2, prevN); if (!S || S.e > .004) return;
  prevN = [S.R[0][1], S.R[1][1], S.R[2][1]]; const M = S.R, p = S.t;
  Mx.set(M[0][0], M[0][1], M[0][2], 0, -M[1][0], -M[1][1], -M[1][2], 0, -M[2][0], -M[2][1], -M[2][2], 0, 0, 0, 0, 1); const q = new T.Quaternion().setFromRotationMatrix(Mx), v = new T.Vector3(p[0], -p[1], -p[2]);
  const now = performance.now(), jump = !tgt || now - seen > 700; tgt = { q, v }; seen = now;
  if (jump) { // la carta mira hacia quien sostiene el móvil, aunque el papel esté girado
    const c = v.clone().negate().applyQuaternion(q.clone().invert()); yaw = Math.round(Math.atan2(c.x, c.z) / (Math.PI / 2)) * Math.PI / 2;
    if (!first) { root.quaternion.copy(q); root.position.copy(v); rise = calm ? 1 : 0; first = true; refit(); fitNow = fit; $('frame').hidden = true; $('dock').hidden = false; navigator.vibrate && navigator.vibrate(30); show(ci, ii, 1); }
    hint('turn', 3200);
  }
}
let rise = 1, fit = 1, fitNow = 1;
// tamaño inicial: la bandeja ocupa casi todo el ancho de la pantalla a la distancia actual; luego queda fijo en la mesa
const refit = () => { if (tgt) fit = Math.min(4, Math.max(.3, 2 * Math.abs(tgt.v.z) * Math.tan(cam.fov * Math.PI / 360) * Math.min(cam.aspect, .8) * .9 / 3.1)); };
function held(dt, snap) { // el plato flota delante de la cámara
  const a = innerWidth / innerHeight, wide = a >= 1.25, sq = !wide && a > .72 && !full, th = Math.tan(cam.fov * Math.PI / 360), poster = mode === 'poster', w = poster ? 3.15 : 3.5, d = Math.max(w / (2 * th * Math.min(a, 1.15)), (wide ? (poster ? 5.6 : 5.3) : poster ? 4.6 : sq ? 6.6 : 4.9) / (2 * th));
  const q = new T.Quaternion().setFromEuler(new T.Euler((poster ? .62 : .5) + pitch, 0, 0)), v = vA.set(wide && !poster && !full ? -Math.max(0, Math.min(1.9, 230 / innerHeight * 2 * d * th, d * th * a - 1.65)) : 0, (poster ? -.02 : .015) * d * th * 2 - (poster ? 0 : wide ? (full ? .7 : 1.15) : full ? 1 : sq ? -.1 : .62), -d), k = snap ? 1 : 1 - Math.exp(-dt * 7);
  root.position.lerp(v, k); root.quaternion.slerp(q, k); yaw += (0 - Math.atan2(Math.sin(yaw), Math.cos(yaw))) * (snap ? 1 : k);
}
function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; fov(); }
function fov() {
  const v = $('cam'); let f = 50; if (mode === 'ar' && v.videoWidth) { const s = Math.max(innerWidth / v.videoWidth, innerHeight / v.videoHeight); f = 2 * Math.atan(innerHeight / (2 * FOC * Math.max(v.videoWidth, v.videoHeight) * s)) * 180 / Math.PI; } cam.fov = f; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); $('cam').addEventListener('resize', fov); $('cam').addEventListener('loadedmetadata', fov);

async function openCam() {
  $('err').hidden = true; const md = navigator.mediaDevices; if (!md || !md.getUserMedia) return fail('no'); $('open').disabled = true;
  try { stream = await md.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); } catch (e) { $('open').disabled = false; return fail(/NotFound|Overconstrained/.test(e.name) ? 'none' : 'no'); }
  $('open').disabled = false; const v = $('cam'); v.srcObject = stream; try { await v.play(); } catch (_) {}
  const tr = stream.getVideoTracks()[0]; try { await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (_) {} tr.onended = () => mode === 'ar' && exit();
  enter('ar'); setFull(false); first = false; tgt = null; prevN = null; seen = 0; $('frame').hidden = false; $('dock').hidden = true; hint('aim'); sc = new Scanner(v, found); fov(); lockT = performance.now();
  try { wake = await navigator.wakeLock.request('screen'); } catch (_) {}
}
let lockT = 0; const fail = k => { $('err').textContent = t(k); $('err').hidden = false; };
function enter(m) { mode = m; document.body.classList.toggle('ar', m === 'ar'); $('poster').hidden = true; $('logo').className = 'off'; $('close').hidden = false; zoom = 1; spin = 0; pitch = 0; board.visible = true; }
function view3d() { enter('view'); setFull(false); $('dock').hidden = false; first = true; rise = 1; fov(); hint('turn', 3000); show(ci, ii); $('all').focus({ preventScroll: true }); }
function exit() {
  sc && sc.stop(); sc = null; stream && stream.getTracks().forEach(k => k.stop()); stream = null; $('cam').srcObject = null; wake && wake.release().catch(() => {}); wake = null;
  mode = 'poster'; document.body.classList.remove('ar'); $('poster').hidden = false; $('logo').className = ''; $('close').hidden = true; $('dock').hidden = true; $('frame').hidden = true; hint(); board.visible = false; zoom = 1; pitch = 0; rise = 1; first = true; fov(); held(0, true);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'ar') $('cam').play().catch(() => {}); });
$('open').onclick = openCam; $('view').onclick = view3d; $('close').onclick = exit; $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('prev2').onclick = () => step(-1); $('next2').onclick = () => step(1); $('less').onclick = () => setFull(true, true); $('more').onclick = () => setFull(false, true);
{ // también deslizando el panel hacia abajo o la barra hacia arriba
  let y = null; const d = $('dock'); d.addEventListener('touchstart', e => { y = e.touches[0].clientY; }, { passive: true }); d.addEventListener('touchend', e => { if (y == null) return; const k = e.changedTouches[0].clientY - y; y = null; if (!full && k > 60) setFull(true); if (full && k < -40) setFull(false); }, { passive: true });
}
 $('all').onclick = () => sheet(true); $('reset').onclick = () => { zoom = 1; spin = 0; sway = 0; pitch = 0; refit(); };
$('lang').onclick = () => { lang = 1 - lang; try { localStorage.setItem('carta-lang', lang); } catch (_) {} texts(); if (cats.length) { paint(); drawBoard(); if (no3d(cur().m)) { signs.forEach(o => dishes.remove(o)); dishes.add(sign()); } } if (!$('hint').hidden) hint(); };

/* ---------- bucle ---------- */
let last = performance.now(), wasLost = false; const ease = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (sc) sc.tick();
  if (mode === 'ar' && first) {
    const lost = now - seen > 1500;
    if (!lost && tgt) { // suavizado: mucho si el móvil está quieto, poco si se mueve
      const m = root.position.distanceTo(tgt.v) / Math.abs(tgt.v.z) + root.quaternion.angleTo(tgt.q) * .5, k = 1 - Math.exp(-dt * (5 + Math.min(1, m * 14) * 26)); root.position.lerp(tgt.v, k); root.quaternion.slerp(tgt.q, k);
    } else held(dt); if (lost !== wasLost) { wasLost = lost; if (lost) hint('lost', 4200); }
  } else if (mode !== 'ar') held(dt);
  else if (now - lockT > 9000 && $('hint').hidden === false && !first) { lockT = now + 1e9; hint('far'); }
  if (!P.size) { idle += dt; vx *= Math.exp(-dt * 3); spin += vx * dt * 30; if (!calm && idle > 1.5) sway += dt; }
  rise = Math.min(1, rise + dt * 1.25); pop = Math.min(1, pop + dt * 2.6);
  stage.rotation.y = yaw; const anch = mode === 'ar' && first && !wasLost; fitNow += ((anch ? fit : 1) - fitNow) * (1 - Math.exp(-dt * 7)); const s = zoom * fitNow * (rise < 1 ? Math.max(.001, ease(Math.min(1, rise * 1.5))) : 1); stage.scale.setScalar(s);
  if (board.visible) { const b = Math.max(0, Math.min(1, (rise - .35) / .65)); board.scale.set(1, Math.max(.001, 1 - (1 - b) ** 3), 1); }
  if (main) { main.rotation.y = spin + sway * .22; const e = Math.max(.001, ease(pop)); main.scale.setScalar(main.userData.s * (.55 + .45 * e)); main.position.x = (1 - pop) ** 2 * .9 * main.userData.dir; }
  if (lid) { // espera a que el plato llegue, se levanta ladeándose y se desvanece
    if (rise >= 1 && pop >= 1) lidT += dt; const u = Math.min(1, Math.max(0, (lidT - .2) / 1.05)), e = u * u * (3 - 2 * u), s = main.scale.x, D = lid.userData;
    lid.scale.setScalar(s); lid.position.set(main.position.x + e * .55 * lidDir, main.position.y + (D.y0 + e * 1.35) * s, 0); lid.rotation.z = -e * .55 * lidDir; const f = Math.max(0, (u - .6) / .4); D.fade(1 - f * f);
    if (u >= 1) { dishes.remove(lid); lid = null; }
  }
  side.forEach((o, i) => { if (o && !calm) { o.position.y = .5 + Math.sin(now / 900 + i * 2) * .025; } });
  root.visible = mode !== 'ar' || first; R.render(scene, cam); requestAnimationFrame(frame);
}
(async () => {
  const D = await (await fetch(RESTAURANTS[0].menu)).json(); setRelief(D.relief); cats = D.cats; ci = cats.findIndex(c => c.id === 'principales'); ii = Math.max(0, cats[ci].items.findIndex(d => d.m === 'kabsa')); texts(); // plato de portada
  await Promise.all(['400 80px Rakkas', '700 40px "Alegreya Sans"', '800 40px "Alegreya Sans"'].map(f => document.fonts.load(f).catch(() => {})));
  board.visible = false; resize(); held(0, true); requestAnimationFrame(frame); await show(ci, ii); first = true;
  window.__carta = { root, stage, cam, get s() { return { mode, first, lost: performance.now() - seen, zoom, ci, ii, yaw }; }, show, scene };
})();
