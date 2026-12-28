// Lee códigos QR en segundo plano para que el 3D no se congele.
importScripts('v/jsQR.js');
onmessage = e => {
  const { data, w, h, id } = e.data;
  let r = null;
  try { r = jsQR(new Uint8ClampedArray(data), w, h, { inversionAttempts: 'dontInvert' }); } catch (_) {}
  const L = r && r.location;
  postMessage({ id, text: r ? r.data : null,
    c: L ? [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map(p => [p.x, p.y]) : null });
};
