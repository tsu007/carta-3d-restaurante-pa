// Seguimiento del QR: busca el código en el vídeo y calcula dónde está en el espacio.
// Unidades: el lado del QR mide 1. Ejes del QR: x derecha, y hacia arriba (sale del papel), z hacia el lector.
const Q = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

export function solve(A, b) { // Gauss con pivote
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    if (Math.abs(M[p][i]) < 1e-12) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function rod(w) { // vector de rotación a matriz
  const t = Math.hypot(...w); if (t < 1e-9) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [x, y, z] = w.map(v => v / t), c = Math.cos(t), s = Math.sin(t), k = 1 - c;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
}
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const proj = (R, t) => Q.map(([x, z]) => { const p = [0, 1, 2].map(i => R[i][0] * x + R[i][2] * z + t[i]); return [p[0] / p[2], p[1] / p[2]]; });
const err = (R, t, m) => proj(R, t).reduce((s, p, i) => s + (p[0] - m[i][0]) ** 2 + (p[1] - m[i][1]) ** 2, 0);

function refine(R, t, m) {
  let e = err(R, t, m), lam = 1e-3;
  for (let it = 0; it < 14; it++) {
    const base = proj(R, t).flat(), res = m.flat().map((v, i) => v - base[i]), J = [];
    for (let k = 0; k < 6; k++) {
      const d = 1e-5, w = [0, 0, 0], tt = [...t]; if (k < 3) w[k] = d; else tt[k - 3] += d;
      J.push(proj(k < 3 ? mul(rod(w), R) : R, tt).flat().map((v, i) => (v - base[i]) / d));
    }
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, q) => s + v * b[q], 0) * (i === j ? 1 + lam : 1)));
    const x = solve(A, J.map(a => a.reduce((s, v, q) => s + v * res[q], 0))); if (!x) break;
    const R2 = mul(rod(x.slice(0, 3)), R), t2 = t.map((v, i) => v + x[i + 3]), e2 = err(R2, t2, m);
    if (t2[2] > 0 && e2 < e) { const g = e - e2; R = R2; t = t2; e = e2; lam *= .3; if (g < 1e-13) break; } else lam *= 8;
  }
  return { R, t, e };
}

/** Esquinas del QR en píxeles (sup-izq, sup-der, inf-der, inf-izq) → postura {R,t,e} en ejes de cámara (z adelante, y abajo). */
export function pose(corners, f, cx, cy, prev) {
  const m = corners.map(([u, v]) => [(u - cx) / f, (v - cy) / f]), A = [], b = [];
  Q.forEach(([x, z], i) => { const [u, v] = m[i]; A.push([x, z, 1, 0, 0, 0, -u * x, -u * z], [0, 0, 0, x, z, 1, -v * x, -v * z]); b.push(u, v); });
  const h = solve(A, b); if (!h) return null;
  let a = [h[0], h[3], h[6]], c = [h[1], h[4], h[7]], t = [h[2], h[5], 1];
  const s = 2 / (Math.hypot(...a) + Math.hypot(...c)); a = nrm(a); t = t.map(v => v * s);
  c = nrm(c.map((v, i) => v - dot(c, a) * a[i])); const n = cross(c, a);
  const R0 = [0, 1, 2].map(i => [a[i], n[i], c[i]]);
  const S1 = refine(R0, t, m);
  // Un cuadrado pequeño admite dos posturas: se prueba también la reflejada respecto a la línea de visión.
  const N = [S1.R[0][1], S1.R[1][1], S1.R[2][1]], v = nrm(S1.t.map(q => -q)), ax = cross(N, v), sn = Math.hypot(...ax);
  let best = S1;
  if (sn > .02) {
    const ang = 2 * Math.atan2(sn, dot(N, v)), S2 = refine(mul(rod(nrm(ax).map(q => q * ang)), S1.R), S1.t, m);
    const up = S => -(S.R[0][1] * S.t[0] + S.R[1][1] * S.t[1] + S.R[2][1] * S.t[2]) > 0;
    if (up(S2)) {
      if (!up(S1)) best = S2;
      else if (Math.max(S1.e, S2.e) < 3 * Math.min(S1.e, S2.e) + 1e-9) {
        // Empate: gana la más parecida a la anterior o, al empezar, la de una mesa horizontal vista desde arriba.
        const ref = prev || [0, -.8, -.6], k = S => S.R[0][1] * ref[0] + S.R[1][1] * ref[1] + S.R[2][1] * ref[2];
        best = k(S1) >= k(S2) ? S1 : S2;
      } else best = S1.e <= S2.e ? S1 : S2;
    }
  }
  return best;
}

export class Scanner {
  constructor(video, onResult) {
    this.v = video; this.cb = onResult; this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d', { willReadFrequently: true });
    this.busy = false; this.id = 0; this.roi = null; this.miss = 0; this.mask = null;
    const got = d => this.got(d);
    try { this.w = new Worker('scan-worker.js'); this.w.onmessage = e => got(e.data); this.w.onerror = () => { this.w = null; this.local(); }; } catch (_) { this.local(); }
  }
  local() { // si el navegador no permite workers
    this.busy = false; if (window.jsQR || this.ld) return; this.ld = 1;
    const s = document.createElement('script'); s.src = 'v/jsQR.js'; document.head.append(s);
  }
  tick() {
    const v = this.v; if (this.busy || v.readyState < 2 || !v.videoWidth || v.currentTime === this.last) return; this.last = v.currentTime;
    const W = v.videoWidth, H = v.videoHeight; let x = 0, y = 0, w = W, h = H;
    if (this.roi && this.miss < 3) [x, y, w, h] = this.roi;
    else if (this.n = (this.n || 0) + 1, this.n % 3) { w = h = Math.min(W, H) * (this.n % 3 === 1 ? .62 : .36); x = (W - w) / 2; y = (H - h) / 2; } // zona central ampliada: códigos pequeños
    const k = Math.min(2, 560 / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
    this.cv.width = cw; this.cv.height = ch; this.g.drawImage(v, x, y, w, h, 0, 0, cw, ch);
    if (this.mask) { const g = this.g; g.fillStyle = '#888'; g.beginPath(); this.mask.forEach(p => g.lineTo((p[0] - x) * k, (p[1] - y) * k)); g.fill(); this.mask = null; }
    const d = this.g.getImageData(0, 0, cw, ch); this.busy = true; this.fr = { x, y, k, W, H };
    if (this.w) this.w.postMessage({ data: d.data.buffer, w: cw, h: ch, id: ++this.id }, [d.data.buffer]);
    else if (window.jsQR) { const r = window.jsQR(d.data, cw, ch, { inversionAttempts: 'dontInvert' }), L = r && r.location; this.got({ text: r && r.data, c: L && [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map(p => [p.x, p.y]) }); }
    else this.busy = false;
  }
  got({ text, c }) {
    this.busy = false; const { x, y, k, W, H } = this.fr;
    if (!c || !text) { this.miss++; if (this.miss > 3) this.roi = null; return this.cb(null); }
    c = c.map(p => [p[0] / k + x, p[1] / k + y]);
    if (this.cb({ text, c, W, H }) === false) { this.mask = c; this.roi = null; this.miss = 9; return; }
    this.miss = 0; const xs = c.map(p => p[0]), ys = c.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), t = Math.min(...ys), d = Math.max(...ys), m = Math.max(b - a, d - t) * .55;
    const rx = Math.max(0, a - m), ry = Math.max(0, t - m); this.roi = [rx, ry, Math.min(W, b + m) - rx, Math.min(H, d + m) - ry];
  }
  stop() { this.w && this.w.terminate(); }
}
