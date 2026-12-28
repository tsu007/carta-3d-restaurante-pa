// Modelos 3D de los platos. Los que tienen foto se levantan con su mapa de relieve; el resto se modela a mano.
import * as T from './v/three.module.min.js';
let REL = {}; const V2 = T.Vector2, cache = new Map(), L = new T.TextureLoader();
export const setRelief = r => { REL = r; };
export const hasPhoto = m => !!REL[m.replace('menu:', '')];
const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .6, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); return k; };
const lathe = (p, m, n = 72) => new T.Mesh(new T.LatheGeometry(p.map(a => new V2(...a)), n), m);
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const brass = () => mat('#d9a648', { metalness: 1, roughness: .24, envMapIntensity: 1.25 });
export const glow = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.55, 'rgba(0,0,0,.72)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return t = new T.CanvasTexture(c); }; })();
export function shadow(r, o = .5) { const m = new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r), new T.MeshBasicMaterial({ map: glow(), transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; m.renderOrder = 1; return m; }
const DEEP = new Set(['harira', 'molokhia', 'kefta', 'shakrieh', 'tabuleh', 'beet', 'mutabal', 'tajin', 'dawood', 'kibbeh', 'paella', 'paellav']);

/* Alturas suavizadas y, en las paredes empinadas (que la foto cenital no ve), de dónde copiar textura de la propia comida. */
function prep(px, n) {
  const N = n * n, h = new Float32Array(N), t = new Float32Array(N), ox = new Float32Array(N), oy = new Float32Array(N), w = new Float32Array(N), cl = v => v < 0 ? 0 : v >= n ? n - 1 : v;
  for (let i = 0; i < N; i++) t[i] = px[4 * i] / 255 * .85 - .25;
  const pass = (src, dst, f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dst[y * n + x] = f(src, x, y); };
  const bl = (a, b) => { const c = new Float32Array(N); pass(a, c, (s, x, y) => (s[y * n + cl(x - 1)] + 2 * s[y * n + x] + s[y * n + cl(x + 1)]) / 4); pass(c, b, (s, x, y) => (s[cl(y - 1) * n + x] + 2 * s[y * n + x] + s[cl(y + 1) * n + x]) / 4); };
  bl(t, h); const mx = new Float32Array(N), R = 11; pass(h, t, (s, x, y) => { let m = -9; for (let k = -R; k <= R; k++) m = Math.max(m, s[y * n + cl(x + k)]); return m; }); pass(t, mx, (s, x, y) => { let m = -9; for (let k = -R; k <= R; k++) m = Math.max(m, s[cl(y + k) * n + x]); return m; });
  const e = n / 4; pass(h, w, (s, x, y) => {
    const gx = (s[y * n + cl(x + 1)] - s[y * n + cl(x - 1)]) * e, gy = (s[cl(y + 1) * n + x] - s[cl(y - 1) * n + x]) * e, g = Math.hypot(gx, gy), i = y * n + x, d = Math.min(.16, (mx[i] - s[i]) * .5) / (g + 1e-5);
    ox[i] = gx * d; oy[i] = gy * d; const q = Math.min(1, Math.max(0, (g - .8) / 1.1)); return q * q * (3 - 2 * q);
  });
  [w, ox, oy].forEach(a => { const c = a.slice(); bl(c, a); }); return { h, ox, oy, w };
}
function food(map) {
  const m = new T.MeshStandardMaterial({ map, roughness: .62, envMapIntensity: .5 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wall; varying vec3 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWall;').replace('#include <map_fragment>', `vec4 a = texture2D(map, vMapUv); vec4 b = textureGrad(map, vMapUv + vWall.xy, dFdx(vWall.xy), dFdy(vWall.xy)); diffuseColor *= mix(a, vec4(b.rgb * .82, b.a), vWall.z);`);
  }; return m;
}
async function relief(k) {
  if (REL[k].glb) return glb(k);
  if (REL[k].drum) return drum(k);
  const R = REL[k], [tx, hi] = await Promise.all([L.loadAsync(`d/${k}.webp`), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `d/${k}-h.png`; })]);
  tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
  const n = hi.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(hi, 0, 0); const F = prep(g.getImageData(0, 0, n, n).data, n);
  const H = (u, v, M = F.h) => { u = Math.min(.9999, Math.max(0, u)) * (n - 1); v = Math.min(.9999, Math.max(0, v)) * (n - 1); const i = u | 0, j = v | 0, a = u - i, b = v - j, q = (x, y) => M[y * n + x]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const dep = Math.max(DEEP.has(k) ? .34 : .13, -R.lo + .05), PR = [[1, 0], [.93, -dep * .45], [.8, -dep * .82], [.62, -dep], [0, -dep]], floor = r => { for (let i = 1; i < 5; i++) if (r >= PR[i][0]) { const a = PR[i], b = PR[i - 1]; return a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]) + .012; } return -dep; };
  const Nr = 150, Na = 256, pos = [], uv = [], ix = [], wall = [], out = a => R.sq ? 1 / Math.pow(Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7, 1 / 7) : 1;
  for (let i = 0; i <= Nr; i++) for (let j = 0; j <= Na; j++) { const r = i / Nr, a = j / Na * 2 * Math.PI, q = r * out(a), x = q * Math.cos(a), z = q * Math.sin(a), u = (x + 1) / 2, v = (z + 1) / 2; pos.push(x, Math.max(H(u, v), floor(r)), z); uv.push(u, 1 - v); wall.push(H(u, v, F.ox), -H(u, v, F.oy), r > .93 ? 0 : H(u, v, F.w)); }
  for (let i = 0; i < Nr; i++) for (let j = 0; j < Na; j++) { const a = i * (Na + 1) + j, b = a + Na + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G.setAttribute('wall', new T.Float32BufferAttribute(wall, 3)); G.setIndex(ix); G.computeVertexNormals();
  const o = new T.Group(), top = new T.Mesh(G, food(tx)); o.add(top);
  // canto y base del plato, con el color de su borde
  const P = [[1, 0], [1.012, -.012], [1.006, -.03], [.93, -dep * .45], [.8, -dep * .82], [.62, -dep], [0, -dep]], sp = [], si = [];
  P.forEach(([r, y]) => { for (let j = 0; j <= Na; j++) { const a = j / Na * 2 * Math.PI, q = r * out(a); sp.push(q * Math.cos(a), y, q * Math.sin(a)); } });
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < Na; j++) { const a = i * (Na + 1) + j, b = a + Na + 1; si.push(a, a + 1, b, a + 1, b + 1, b); }
  const S = new T.BufferGeometry(); S.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); S.setIndex(si); S.computeVertexNormals();
  o.add(new T.Mesh(S, mat(R.rim, { roughness: .4 }))); o.position.y = dep; const w = new T.Group(); w.add(o); return w;
}
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const pixels = i => { const c = document.createElement('canvas'), n = c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, n, i.height).data; };
/* Modelo completo: tapa con relieve y pared de 360° sacada de la foto. */
async function drum(k) {
  const R = REL[k], { H: h, r: rf } = R.drum, [tt, tw, hi] = await Promise.all([L.loadAsync(`d/${k}-t.webp`), L.loadAsync(`d/${k}-w.webp`), image(`d/${k}-t-h.png`)]);
  [tt, tw].forEach(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }); tw.wrapS = T.MirroredRepeatWrapping; tw.needsUpdate = true;
  const n = hi.width, F = prep(pixels(hi), n), g = new T.Group(), pw = pixels(tw.image), W = tw.image.width, Hh = tw.image.height;
  const at = (x, z) => F.h[Math.min(n - 1, Math.round((z + 1) / 2 * (n - 1))) * n + Math.min(n - 1, Math.round((x + 1) / 2 * (n - 1)))], lum = (u, v) => { u = Math.abs(((u % 2) + 2) % 2); if (u > 1) u = 2 - u; const i = 4 * (Math.min(Hh - 1, v * Hh | 0) * W + Math.min(W - 1, u * W | 0)); return (pw[i] + pw[i + 1] + pw[i + 2]) / 765; };
  const Na = 288, grid = (rows, f) => { const p = [], q = [], ix = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= Na; j++) f(i / rows, j / Na, p, q); for (let i = 0; i < rows; i++) for (let j = 0; j < Na; j++) { const a = i * (Na + 1) + j, b = a + Na + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(q, 2)); G.setIndex(ix); G.computeVertexNormals(); return G; };
  const edge = r => r > .9 ? -.075 * ((r - .9) / .1) ** 2 : 0, y0 = .06, m = t => new T.MeshStandardMaterial({ map: t, roughness: .66, envMapIntensity: .45, side: T.DoubleSide });
  g.add(new T.Mesh(grid(90, (r, t, p, q) => { const a = t * 2 * Math.PI - Math.PI, x = r * Math.sin(a), z = r * Math.cos(a); p.push(x * rf, y0 + h + at(x, z) * Math.min(1, (1 - r) * 8) * rf + edge(r), z * rf); q.push((x + 1) / 2, 1 - (z + 1) / 2); }), m(tt)));
  g.add(new T.Mesh(grid(46, (v, t, p, q) => { const a = t * 2 * Math.PI - Math.PI, u = a / Math.PI * 2 + .5, b = 4 * v * (1 - v), r = rf * (1 + .025 * b + v * .02 + (lum(u, v) - .4) * .07 * b); p.push(r * Math.sin(a), y0 + (h - .075) * (1 - v), r * Math.cos(a)); q.push(u, 1 - v); }), m(tw)));
  g.add(plate(R.rim, 1.08)); return g;
}
/* Modelos completos hechos con varias fotos (Meshy, Tripo…): d/<plato>.glb y "glb": true en menu.json. */
async function glb(k) {
  const { GLTFLoader } = await import('./v/GLTFLoader.js'), o = (await new GLTFLoader().loadAsync(`d/${k}.glb`)).scene, b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), f = 2 / Math.max(s.x, s.z), g = new T.Group();
  o.traverse(m => { if (m.isMesh && !m.material.metalnessMap) m.material.metalness = 0; });
  o.position.set(-c.x, -b.min.y, -c.z); g.add(o); g.scale.setScalar(f); const w = new T.Group(); w.add(g); return w;
}
function plate(c = '#f3ece0', r = 1) { return lathe([[0, .02], [r * .62, .02], [r * .7, .035], [r * .97, .12], [r, .125], [r * .99, .1], [r * .7, 0], [0, 0]], mat(c, { roughness: .3, side: T.DoubleSide })); }
/* Sin vista 3D: tapa roja. Los tajines llevan su tapa cónica. */
const red = () => mat('#d3131f', { metalness: .25, roughness: .28, envMapIntensity: 1.1 });
const CONE = [[1, 0], [1, .05], [.95, .085], [.86, .15], [.74, .25], [.6, .38], [.46, .53], [.33, .68], [.22, .82], [.155, .92], [.14, .97]], CUP = [[.14, 0], [.13, .03], [.2, .1], [.23, .17], [.2, .19], [.12, .15], [0, .14]];
function redTajine() {
  const g = new T.Group(), c = red(), up = p => p.map(([x, y]) => [x * .95, y * 1.05 + .3]);
  g.add(lathe([[0, .02], [.6, .02], [.88, .12], [1.02, .3], [1.03, .34], [.97, .34], [.95, .3], [0, .3]], mat('#a9532a', { roughness: .5, side: T.DoubleSide })), lathe(up(CONE), c, 96));
  const k = lathe(CUP, c); k.position.y = 1.31; g.add(k); return g;
}
function bands() { // decoración pintada de la tapa de tajín
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c8772c'; x.fillRect(0, 0, 1024, 256);
  const row = (y, h, bg, f) => { x.fillStyle = bg; x.fillRect(0, y, 1024, h); for (let i = 0; i < 32; i++) f(i * 32 + 16, y + h / 2, h); }, dia = (a, b, r, q) => { x.fillStyle = q; x.beginPath(); x.moveTo(a, b - r); x.lineTo(a + r * .8, b); x.lineTo(a, b + r); x.lineTo(a - r * .8, b); x.fill(); };
  row(196, 26, '#12503a', (a, b) => dia(a, b, 10, '#fbe6bd')); row(120, 52, '#fbe6bd', (a, b) => { dia(a, b, 23, '#9c1c1c'); dia(a, b, 11, '#eebb55'); }); row(76, 18, '#12503a', (a, b) => dia(a, b, 6, '#eebb55'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* Tapa que se levanta sobre los platos con vista 3D. fit() la ajusta para que no asome nada. */
export function makeLid(tajine) {
  const g = new T.Group(), m = tajine ? new T.MeshStandardMaterial({ map: bands(), roughness: .42, side: T.DoubleSide }) : Object.assign(brass(), { side: T.DoubleSide }), knob = new T.Group(), E = .6, dome = [];
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI / 2; dome.push([Math.cos(a) ** E + .0001, Math.sin(a) ** E]); }
  const body = lathe(tajine ? CONE : dome, m, 96); g.add(body, knob);
  const mats = [m]; if (tajine) { const k = mat('#c8772c', { roughness: .42, side: T.DoubleSide }); mats.push(k); knob.add(lathe(CUP, k)); }
  else { const e = new T.Mesh(new T.TorusGeometry(1, .02, 10, 96), m); e.rotation.x = Math.PI / 2; body.add(e); knob.add(mesh(new T.CylinderGeometry(.035, .06, .1, 20), m, 0, .03, 0), mesh(new T.SphereGeometry(.095, 24, 16), m, 0, .13, 0)); }
  const top = q => { if (!tajine) return q >= 1 ? 1e-3 : (1 - q ** (2 / E)) ** (E / 2); for (let i = 1; i < CONE.length; i++) if (q >= CONE[i][0]) { const a = CONE[i], b = CONE[i - 1], w = a[0] === b[0] ? 0 : (q - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * w; } return 1; };
  g.userData = { fade: o => mats.forEach(k => { const t = o < 1; if (k.transparent !== t) { k.transparent = t; k.needsUpdate = true; } k.opacity = o; k.depthWrite = !t; }) };
  g.userData.fit = dish => {
    dish.updateMatrixWorld(true); const v = new T.Vector3(), pts = []; let R = 0, rim = 0;
    dish.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += p.count > 4000 ? 7 : 1) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const q = Math.hypot(v.x, v.z); pts.push([q, v.y]); R = Math.max(R, q); } });
    pts.forEach(p => { if (p[0] > R * .97) rim = Math.max(rim, p[1]); });
    const r = tajine ? R * .97 : Math.min(1.44, R * 1.09), y0 = tajine ? rim - .01 : .01; let h = tajine ? 1.05 : .6; pts.forEach(([q, y]) => { if (q < r * .97 && y > y0) h = Math.max(h, (y - y0) / top(q / r) * 1.06); }); h = Math.min(h, 1.7);
    body.scale.set(r, h, r); knob.position.y = tajine ? h * .97 : h; g.userData.y0 = y0; g.userData.h = h;
  };
  return g;
}
function cloche() {
  const g = new T.Group(), b = red(), p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI / 2; p.push([.8 * Math.cos(a) + .0001, .62 * Math.sin(a) + .1]); }
  g.add(plate('#f3ece0'), lathe([[.86, .06], [.87, .09], [.82, .11], ...p], b, 96), mesh(new T.SphereGeometry(.085, 24, 16), b, 0, .8, 0), mesh(new T.CylinderGeometry(.03, .05, .08, 20), b, 0, .73, 0));
  const t = new T.Mesh(new T.TorusGeometry(.79, .012, 10, 90), b); t.rotation.x = Math.PI / 2; t.position.y = .17; g.add(t); return g;
}
function burger() {
  const g = new T.Group(), bun = mat('#c9803a', { roughness: .45 }), r = rnd(7); g.add(plate());
  g.add(lathe([[0, .04], [.5, .04], [.56, .1], [.55, .19], [0, .2]], bun), lathe([[0, .3], [.56, .29], [.6, .34], [.59, .4], [0, .41]], mat('#5b2f1c', { roughness: .95 })));
  const le = new T.TorusGeometry(.54, .05, 8, 90), q = le.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)); q.setZ(i, q.getZ(i) * .6 + .035 * Math.sin(a * 13)); } le.computeVertexNormals(); const lt = new T.Mesh(le, mat('#7fae3c', { side: T.DoubleSide })); lt.rotation.x = Math.PI / 2; lt.position.y = .25; g.add(lt);
  const ch = mesh(new T.BoxGeometry(.92, .025, .92), mat('#f2b632'), 0, .42, 0); ch.rotation.y = .6; g.add(ch); for (let i = 0; i < 3; i++) g.add(mesh(new T.CylinderGeometry(.24, .24, .05, 30), mat('#c63a26', { roughness: .3 }), .28 * Math.cos(i * 2.1), .46, .28 * Math.sin(i * 2.1)));
  const dome = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI / 2; dome.push([.6 * Math.cos(a) + .0001, .5 + .36 * Math.sin(a)]); } g.add(lathe([[0, .49], [.57, .49], ...dome], bun));
  const se = new T.SphereGeometry(.022, 8, 6), sm = mat('#f6e3b8'); for (let i = 0; i < 46; i++) { const a = r() * 6.28, e = .35 + r() * 1.15, s = mesh(se, sm, .6 * Math.cos(e) * Math.cos(a), .5 + .365 * Math.sin(e), .6 * Math.cos(e) * Math.sin(a)); s.scale.set(1.3, .5, .8); s.rotation.y = r() * 6; g.add(s); } return g;
}
function fries() {
  const g = new T.Group(), r = rnd(11); g.add(lathe([[0, .02], [.48, .02], [.7, .4], [.73, .4], [.52, 0], [0, 0]], mat('#a81e22', { side: T.DoubleSide, roughness: .5 })));
  const bx = new T.BoxGeometry(.075, .62, .075), cs = ['#efc152', '#e9b440', '#f4cd6a', '#dca035'].map(c => mat(c)); for (let i = 0; i < 74; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .47, f = mesh(bx, cs[i % 4], d * Math.cos(a), .32 + r() * .2, d * Math.sin(a)); f.rotation.set((r() - .5) * 1.1 + Math.sin(a) * d * .9, r() * 3, (r() - .5) * 1.1 - Math.cos(a) * d * .9); f.scale.y = .75 + r() * .45; g.add(f); } return g;
}
function mint(g, y, n = 6) { const le = new T.SphereGeometry(.11, 14, 8); le.scale(.6, .1, 1); le.translate(0, 0, .1); const m = mat('#3f8f3a', { roughness: .7 }); for (let i = 0; i < n; i++) { const l = new T.Mesh(le, m); l.position.set(0, y + (i % 4) * .035, 0); l.rotation.set(-.2 - (i % 4) * .3, i / n * 6.28, 0, 'YXZ'); g.add(l); } }
const glassM = () => new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .2, roughness: .05, metalness: .1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2 });
const liquid = (c, o) => new T.MeshStandardMaterial({ color: c, transparent: o < 1, opacity: o, roughness: .15, envMapIntensity: .8 });
function tall(k) {
  const [c, o, y] = { cola: ['#3a140b', .96, 1.06], agua: ['#9fd3ea', .45, 1.02], gas: ['#a9d9ee', .45, 1.02], naranja: ['#f59a1b', .97, 1.06], limon: ['#e6dc7a', .85, 1.06], ayran: ['#fbfaf4', 1, 1.08], cerveza: ['#dc9a22', .9, .94] }[k], g = new T.Group(), rr = t => .33 + .09 * t, r = rnd(5);
  g.add(lathe([[0, 0], [.33, 0], [.42, 1.25], [.4, 1.25], [.31, .06], [0, .06]], glassM())); const l = lathe([[0, .07], [rr(0) - .025, .07], [rr(y / 1.25) - .025, y], [0, y]], liquid(c, o)); l.renderOrder = 1; g.add(l);
  if (/cola|limon|agua/.test(k)) for (let i = 0; i < 4; i++) { const b = mesh(new T.BoxGeometry(.19, .19, .19), new T.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .55, roughness: .1 }), (r() - .5) * .34, y + (r() - .5) * .08, (r() - .5) * .34); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b); }
  if (k === 'cerveza') g.add(lathe([[0, y], [.39, y], [.405, 1.2], [.34, 1.27], [0, 1.29]], mat('#fff8e6', { roughness: .95 })));
  if (k === 'gas' || k === 'cerveza' || k === 'cola') { const b = new T.SphereGeometry(.012, 6, 6), m = new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .75 }); for (let i = 0; i < 40; i++) { const a = r() * 6.3, h = .12 + r() * .8; g.add(mesh(b, m, (rr(h / 1.25) - .02) * Math.cos(a), h, (rr(h / 1.25) - .02) * Math.sin(a))); } }
  if (k === 'naranja' || k === 'limon') { const s = new T.Group(), a = k === 'naranja' ? ['#f08a12', '#fdc05a'] : ['#e8d23a', '#f7f0a8']; s.add(new T.Mesh(new T.CylinderGeometry(.2, .2, .035, 36), mat(a[0]))); const f = new T.Mesh(new T.CylinderGeometry(.175, .175, .04, 36), mat(a[1])); s.add(f); s.rotation.set(Math.PI / 2, 0, .5); s.position.set(.4, 1.22, 0); g.add(s); if (k === 'limon') mint(g, 1.08, 5); } return g;
}
function tea(k) {
  const g = new T.Group(), c = { menta: '#a8a022', negro: '#7c2a0c', manzanilla: '#e5b52e', tila: '#e3c766', palestino: '#a5480f', leche: '#c99a6c', cafe: '#23110a' }[k], b = brass();
  g.add(lathe([[0, .02], [.5, .02], [.66, .07], [.67, .06], [.5, 0], [0, 0]], b));
  if (k === 'cafe') { g.add(lathe([[0, .06], [.16, .06], [.2, .12], [.31, .42], [.33, .5], [.31, .5], [.27, .4], [0, .36]], mat('#fbf6ea', { roughness: .25, side: T.DoubleSide })), lathe([[0, .43], [.285, .43]], mat(c, { roughness: .2 }))); const t = new T.Mesh(new T.TorusGeometry(.32, .012, 8, 60), b); t.rotation.x = Math.PI / 2; t.position.y = .5; g.add(t); g.scale.setScalar(1.25); return g; }
  const w = y => .27 + .09 * Math.pow(Math.abs(y - .42) / .5, 1.6), p = [], q = []; for (let i = 0; i <= 24; i++) { const y = .06 + i / 24 * .88; p.push([w(y), y]); if (y < .8 && y > .1) q.push([w(y) - .018, y]); }
  g.add(lathe([[0, .06], ...p], glassM())); const l = lathe([[0, .1], ...q, [0, q[q.length - 1][1]]], liquid(c, k === 'leche' ? 1 : .88)); l.renderOrder = 1; g.add(l);
  [[.93, .012], [.62, .014], [.52, .009]].forEach(([y, r]) => { const t = new T.Mesh(new T.TorusGeometry(w(y) + .002, r, 8, 64), b); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); });
  const dm = new T.OctahedronGeometry(.032); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, d = mesh(dm, b, (w(.57) + .004) * Math.cos(a), .57, (w(.57) + .004) * Math.sin(a)); d.scale.set(1, 1.1, .35); d.rotation.y = -a + Math.PI / 2; g.add(d); }
  if (k === 'menta') mint(g, .84, 13); g.scale.setScalar(1.15); return g;
}
function baklava() {
  const g = new T.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), r = rnd(3); x.fillStyle = '#d98f2e'; x.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 5) { x.strokeStyle = ['#f3cf83', '#b56a1c', '#e9b356', '#8d4c12'][(r() * 4) | 0]; x.lineWidth = 1.5 + r() * 2.5; x.beginPath(); for (let i = 0; i <= 256; i += 16) x.lineTo(i, y + (r() - .5) * 4); x.stroke(); } x.fillStyle = '#7d8f2c'; x.fillRect(0, 56, 256, 13);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const side = new T.MeshStandardMaterial({ map: t, roughness: .3 }), top = mat('#d58a2a', { roughness: .22 }), pi = [mat('#8fae3a'), mat('#6f8f2b'), mat('#b0c65a')], nut = new T.IcosahedronGeometry(.028, 0); g.add(plate('#1f5a4c'));
  [[-.36, .05, .1, .2], [.36, .05, .16, -.25], [0, .05, -.42, .05], [.02, .4, -.02, .5]].forEach(([a, y, z, ro]) => { const p = new T.Group(); p.add(mesh(new T.BoxGeometry(.52, .32, .52), [side, side, top, top, side, side], 0, .18, 0)); for (let i = 0; i < 60; i++) { const n = mesh(nut, pi[i % 3], (r() - .5) * .3, .35 + r() * .05, (r() - .5) * .3); n.rotation.set(r() * 3, r() * 3, 0); p.add(n); } p.position.set(a, y, z); p.rotation.y = ro + Math.PI / 4; g.add(p); }); return g;
}
const HAND = { 'cloche:tajin': redTajine, cloche, burger, fries, baklava };
async function make(m) {
  if (m.startsWith('menu:')) { const k = m.slice(5), g = new T.Group(), a = await build(k), f = fries(); a.scale.multiplyScalar(.66); a.position.set(-.3, 0, .18); f.scale.setScalar(.5); f.position.set(.52, 0, -.34); g.add(a, f); if (k !== 'burger') { const c = tall('cola'); c.scale.setScalar(.62); c.position.set(-.42, 0, -.72); g.add(c); } return g; }
  if (m.startsWith('g:')) return tall(m.slice(2)); if (m.startsWith('t:')) return tea(m.slice(2));
  return HAND[m] ? HAND[m]() : relief(m);
}
/** Devuelve una copia del modelo; la geometría y las texturas se comparten. */
export async function build(m) { if (!cache.has(m)) cache.set(m, make(m).catch(() => { cache.delete(m); return cloche(); })); return (await cache.get(m)).clone(); }
