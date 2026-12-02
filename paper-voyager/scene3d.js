// Paper Voyager · scene3d.js — Escena 3D de papel del runner.
// Un solo renderer se mueve entre pantallas; cada escena tiene su cámara, luz y actualización.
// En el santuario la grilla de tiles (world.js) manda: cada ítem va al centro de sus casillas y la
// grilla sólo se dibuja en modo construcción.
import * as THREE from 'three';
import * as paper from './paper.js';

const CREAM = '#FFF4DC';
let E = null; // motor compartido

export const webgl = (() => { let ok; return () => ok ??= (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })(); })();

// ---------- Hora del día ----------
const KEYS = [
  { h: 0, top: '#0B0A1E', bot: '#2A2148', sun: '#8FA3FF', si: .5, amb: .75, night: 1, tint: '#5A5A9A' },
  { h: 5, top: '#141233', bot: '#3A2C5E', sun: '#9AA8FF', si: .55, amb: .75, night: .9, tint: '#6A5F9A' },
  { h: 6.5, top: '#3B2C6B', bot: '#F2A65A', sun: '#FFB27A', si: 1.5, amb: .85, night: .3, tint: '#C99AA8' },
  { h: 9, top: '#3F7FD0', bot: '#BFD9E8', sun: '#FFF1D6', si: 2.3, amb: 1.05, night: 0, tint: '#FFFFFF' },
  { h: 16, top: '#4A86D0', bot: '#F0D2A6', sun: '#FFE2B0', si: 2.2, amb: 1, night: 0, tint: '#FFF0DC' },
  { h: 18.5, top: '#43296A', bot: '#F2A65A', sun: '#FF9A5A', si: 1.7, amb: .85, night: .25, tint: '#D89AA0' },
  { h: 20, top: '#1A1438', bot: '#B85A78', sun: '#C07AFF', si: .7, amb: .7, night: .75, tint: '#8A6A9A' },
  { h: 21.5, top: '#0B0A1E', bot: '#2A2148', sun: '#8FA3FF', si: .5, amb: .75, night: 1, tint: '#5A5A9A' },
  { h: 24, top: '#0B0A1E', bot: '#2A2148', sun: '#8FA3FF', si: .5, amb: .75, night: 1, tint: '#5A5A9A' },
];
let fixedHour = null;
// Luz fija por mundo (el runner no sigue la hora real, así nunca queda a oscuras)
export function setHour(h) { fixedHour = h; }
export function hourNow() {
  if (fixedHour !== null) return fixedHour;
  const q = new URLSearchParams(location.search).get('hora');
  if (q !== null && !isNaN(+q)) return +q;
  const d = new Date(); return d.getHours() + d.getMinutes() / 60;
}
function skyAt(h) {
  const i = KEYS.findIndex(k => k.h > h), a = KEYS[i - 1], b = KEYS[i], t = (h - a.h) / (b.h - a.h);
  const mix = x => new THREE.Color(a[x]).lerp(new THREE.Color(b[x]), t);
  const n = x => a[x] + (b[x] - a[x]) * t;
  return { top: mix('top'), bot: mix('bot'), sun: mix('sun'), tint: mix('tint'), si: n('si'), amb: n('amb'), night: n('night') };
}

// ---------- Texturas pintadas ----------
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// SVG procedural → recorte de papel (borde crema)
const texCache = new Map();
// Arranque en frío: el recorte de papel de cada sprite (borde + grano, píxel por píxel) espera a que la pantalla de bienvenida esté visible,
// así no compite con ella; se hornea mientras el jugador mira la bienvenida. Fuera del arranque, la puerta está abierta.
let texGate = Promise.resolve();
export function holdTextures(p) { texGate = Promise.race([p, new Promise(r => setTimeout(r, 12000))]); }
// Máscara de emisión: deja encendidos sólo los píxeles amarillos del dibujo (el puntito del farol)
function dotMask(t) {
  const src = t.image, w = src.width || 256, h = src.height || 256, c = canvas(w); c.height = h;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2]; const yel = r > 200 && g > 150 && b < 150 && r - b > 90; p[i] = p[i + 1] = p[i + 2] = yel ? 255 : 0; p[i + 3] = 255; }
  x.putImageData(d, 0, 0); return tex(c);
}
let _sn = null; // ruido gris claro (≈ 0.86–1): textura de papel para las figuras recortadas
function spriteNoise() { if (_sn) return _sn; _sn = canvas(96); const x = _sn.getContext('2d'), d = x.createImageData(96, 96); for (let i = 0; i < d.data.length; i += 4) { const v = 236 + Math.random() * 20 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return _sn; }
// Caché persistente de sprites ya horneados (Cache Storage): el recorte de papel se calcula una sola vez por dibujo y en las recargas
// siguientes (después de cada viaje la página se recarga) se carga el PNG ya listo, que se decodifica fuera del hilo principal.
const SPRITE_CACHE = 'pv-sprites-v1';
let _spc = null;
const spriteCache = () => _spc || (_spc = (typeof caches !== 'undefined' ? caches.open(SPRITE_CACHE).catch(() => null) : Promise.resolve(null)));
const spriteKey = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return '/__pv_sprite/' + h.toString(36) + '-' + s.length.toString(36) + (paper.grainOn() ? 'g' : 'n') + '.png'; };
function paperTexture(svg) {
  if (texCache.has(svg)) return texCache.get(svg);
  const S = 256, M = 12, c = canvas(S), t = tex(c);
  t.userData.paper = true; // sceneReady espera a que esté horneada (userData.ok)
  texCache.set(svg, t);
  const key = spriteKey(svg);
  spriteCache().then(cc => cc && cc.match(key)).then(r => r && r.blob()).then(b => b && createImageBitmap(b)).then(bm => {
    if (bm) { c.getContext('2d').drawImage(bm, 0, 0); bm.close?.(); t.needsUpdate = true; t.userData.ok = true; return; }
    bakePaper(svg, S, M, c, t, key);
  }).catch(() => bakePaper(svg, S, M, c, t, key));
  return t;
}
function bakePaper(svg, S, M, c, t, key) {
  // los SVG del elenco ya traen xmlns (y algunos width/height): se quitan antes de agregarlos, porque un atributo repetido invalida el SVG y Safari/Chrome no lo dibujan (el héroe quedaba invisible en la carrera)
  const s = svg.replace(/<svg\b([^>]*)>/, (m, at) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + S + '" height="' + S + '"' + at.replace(/\s(xmlns|width|height)=("[^"]*"|'[^']*')/g, '') + '>');
  const img = new Image();
  img.onload = () => texGate.then(() => {
    const base = canvas(S), b = base.getContext('2d');
    b.drawImage(img, M, M, S - 2 * M, S - 2 * M);
    const o = c.getContext('2d'), r = 3;
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; o.drawImage(base, Math.cos(a) * r, Math.sin(a) * r); }
    o.globalCompositeOperation = 'source-in'; o.fillStyle = CREAM; o.fillRect(0, 0, S, S);
    o.globalCompositeOperation = 'source-over'; o.drawImage(base, 0, 0);
    if (paper.grainOn()) { // grano de cartulina suave (como #pvGrain en la interfaz), sólo sobre la silueta
      const gr = canvas(S), gx = gr.getContext('2d'); gx.fillStyle = gx.createPattern(spriteNoise(), 'repeat'); gx.fillRect(0, 0, S, S);
      gx.globalCompositeOperation = 'destination-in'; gx.drawImage(c, 0, 0);
      o.globalCompositeOperation = 'multiply'; o.drawImage(gr, 0, 0); o.globalCompositeOperation = 'source-over';
      // como el ícono: un poco más de saturación y brillo para que el grano no apague los colores
      const id = o.getImageData(0, 0, S, S), d = id.data;
      for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const r = d[i], g = d[i + 1], bl = d[i + 2], L = .299 * r + .587 * g + .114 * bl;
        d[i] = Math.min(255, (L + (r - L) * 1.14) * 1.05); d[i + 1] = Math.min(255, (L + (g - L) * 1.14) * 1.05); d[i + 2] = Math.min(255, (L + (bl - L) * 1.14) * 1.05); }
      o.putImageData(id, 0, 0);
    }
    t.needsUpdate = true; t.userData.ok = true;
    // guardar el resultado para las próximas cargas (cuando el navegador esté libre)
    const save = () => c.toBlob(b => { if (b) spriteCache().then(cc => cc && cc.put(key, new Response(b, { headers: { 'Content-Type': 'image/png' } }))).catch(() => {}); }, 'image/png');
    if (window.requestIdleCallback) requestIdleCallback(save, { timeout: 1500 }); else setTimeout(save, 300);
  });
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

// ---------- Horizonte de papel: cada silueta se pinta una vez en un canvas (cacheado) como cartulina recortada ----------
const ridgeCache = new Map();
const shade = (c, t, to = '#3A2A3E') => { const a = new THREE.Color(c), b = new THREE.Color(to); return '#' + a.lerp(b, t).getHexString(); };
function ridgeTexture(kind, w, h, color, seedN, snow) {
  const key = [kind, w, h, color, seedN, snow].join('|');
  if (ridgeCache.has(key)) return ridgeCache.get(key);
  const W = 512, H = Math.max(64, Math.round(W * h / w)), PD = 16, c = canvas(W + 2 * PD, H + 2 * PD), g = c.getContext('2d'), rnd = mulberry(seedN * 977 + 13);
  g.translate(PD, PD);
  const X = u => (u + .5) * W, Y = v => H - v * H; // u: -.5..+.5 del ancho, v: 0..1 de la altura
  const path = pts => { g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); };
  const sub = (a, b, n, j) => Array.from({ length: n }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, Math.max(0, a[1] + (b[1] - a[1]) * t + (i ? (rnd() - .5) * j : 0))]; });
  const deco = []; // recortes interiores (ventanas), en coordenadas u,v,w,h
  let pts = [];
  if (kind === 'peak') {
    const base = [[-.5, 0], [-.22, .62], [-.15, .56], [-.12, .5], [-.05, .78], [0, 1], [.06, .86], [.1, .7], [.14, .55], [.19, .66], [.24, .7], [.5, 0]];
    base.forEach((p0, i) => { if (i < base.length - 1) pts.push(...sub(p0, base[i + 1], 5, .035)); }); pts.push([.5, 0]);
  } else if (kind === 'city') {
    let u = -.5, i = Math.round(Math.abs(seedN) + w); pts.push([-.5, 0]); const ext = [];
    while (u < .5) {
      const bw = .05 + ((i * 37) % 5) * .012, bh = (.38 + ((i * 53) % 7) * .09) * .8, ue = Math.min(.5, u + bw), mid = (u + ue) / 2, bi = i % 6;
      pts.push([u, bh]);
      if (bi === 1 && bw > .085) { for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; pts.push([mid - (ue - u) * .4 * Math.cos(a), bh + (ue - u) * .4 * w / h * Math.sin(a) * .9]); } pts.push([ue - (ue - u) * .1, bh]); }
      else if (bi === 3) { pts.push([mid - .004, bh], [mid - .004, bh + .17], [mid + .004, bh + .17], [mid + .004, bh]); }
      else if (bi === 4 && bw > .055) { const tw = (ue - u) * .3; pts.push([mid - tw, bh], [mid - tw, bh + .05], [mid - tw * 1.2, bh + .05], [mid - tw * 1.2, bh + .1], [mid, bh + .13], [mid + tw * 1.2, bh + .1], [mid + tw * 1.2, bh + .05], [mid + tw, bh + .05], [mid + tw, bh]); }
      else if (bi === 5) { pts.push([u + (ue - u) * .15, bh], [u + (ue - u) * .15, bh + .035], [u + (ue - u) * .55, bh + .035], [u + (ue - u) * .55, bh]); }
      pts.push([ue, bh]);
      const cols = Math.max(1, Math.floor((ue - u) / .016)), rows = Math.floor(bh / .11);
      for (let a = 0; a < cols; a++) for (let b = 1; b < rows; b++) if (rnd() < .5) deco.push([u + (ue - u) * (a + .5) / cols, b * .1, .007, .028]);
      ext.push([u, ue, bh]); u = ue; i++;
    }
    pts.push([.5, 0]);
    pts = pts.map(([a, b]) => [a, b]);
  } else { // colinas: la misma curva de antes con ondulaciones irregulares
    const ph = rnd() * 6, ph2 = rnd() * 6, N = 64;
    for (let k = 0; k <= N; k++) { const t = k / N, e = t < .5 ? (() => { const q = t * 2, u = 1 - q; return 3 * u * q * q * 1 + q * q * q; })() : (() => { const q = (1 - t) * 2, u = 1 - q; return 3 * u * q * q + q * q * q; })(); pts.push([t - .5, Math.max(0, e * (1 + .05 * Math.sin(t * 19 + ph) + .035 * Math.sin(t * 43 + ph2)))]); }
    pts.push([.5, 0]);
  }
  const body = color, dark = shade(color, .16), rim = '#FFF4DC';
  // sombra suave sobre la capa de atrás
  g.save(); g.shadowColor = 'rgba(40,28,50,.42)'; g.shadowBlur = 10; g.shadowOffsetY = 3; g.fillStyle = body; path(pts); g.fill(); g.restore();
  // borde crema fino arriba
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = rim; path(pts); g.stroke();
  g.fillStyle = body; path(pts); g.fill();
  g.save(); path(pts); g.clip();
  // capa inferior desplazada, más oscura (queda una franja de papel claro arriba)
  g.translate(0, 9); g.fillStyle = dark; path(pts); g.fill(); g.translate(0, -9);
  if (snow) { g.fillStyle = '#F8FBFD'; g.beginPath(); g.moveTo(-5, -5); g.lineTo(W + 5, -5); const zz = []; for (let k = 20; k >= 0; k--) zz.push([k / 20 * W, Y(.7 + (k % 2 ? -.07 : .01) + (rnd() - .5) * .03)]); zz.forEach(([a, b]) => g.lineTo(a, b)); g.closePath(); g.fill(); g.fillStyle = 'rgba(150,175,200,.25)'; g.translate(0, 6); g.fill(); g.translate(0, -6); }
  deco.forEach(([u, v, dw, dh]) => { g.fillStyle = shade(body, .22); g.fillRect(X(u) - dw * W / 2, Y(v) - dh * H, dw * W, dh * H); });
  for (let k = 0; k < 260; k++) { g.fillStyle = k % 3 ? 'rgba(90,60,30,.10)' : 'rgba(255,255,255,.13)'; g.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); } // grano
  g.restore();
  const t = tex(c); t.anisotropy = 2; ridgeCache.set(key, t); return t;
}
export const ridgeURL = (kind, w, h, color, seedN, snow) => ridgeTexture(kind, w, h, color, seedN, snow).image.toDataURL(); // para el splash del primer arranque (HTML)
function radialTex(stops) {
  const c = canvas(64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return tex(c);
}
let _blob, _dot, _glow, _pool;
const glowTex = () => _glow ??= radialTex([[0, 'rgba(255,214,120,.95)'], [.25, 'rgba(255,190,90,.5)'], [.6, 'rgba(255,160,60,.14)'], [1, 'rgba(255,150,50,0)']]);
const poolTex = () => _pool ??= radialTex([[0, 'rgba(255,200,110,.75)'], [.5, 'rgba(255,180,90,.3)'], [1, 'rgba(255,170,80,0)']]);
// materiales compartidos por todos los faroles (se reutilizan; sólo cambia la opacidad según la noche)
let _gm, _pm;
const glowMat = () => _gm ??= new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
const poolMat = () => _pm ??= new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false });
const blobTex = () => _blob ??= radialTex([[0, 'rgba(20,12,30,.62)'], [.6, 'rgba(20,12,30,.28)'], [1, 'rgba(20,12,30,0)']]);
const dotTex = () => _dot ??= radialTex([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);

function grassTexture(w, h) {
  const P = 96, c = canvas(w * P, h * P), x = c.getContext('2d'), rnd = mulberry(7);
  x.fillStyle = '#76A95C'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < w * h * 16; i++) {
    x.fillStyle = rnd() < .5 ? 'rgba(140,192,110,.5)' : 'rgba(86,140,72,.4)';
    x.beginPath(); x.ellipse(rnd() * c.width, rnd() * c.height, 12 + rnd() * 30, 6 + rnd() * 14, rnd() * 3, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(170,216,128,.75)'; x.lineWidth = 3; x.lineCap = 'round';
  for (let i = 0; i < w * h * 26; i++) { const px = rnd() * c.width, py = rnd() * c.height; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 2, py - 6, px + (rnd() - .5) * 8, py - 10 - rnd() * 6); x.stroke(); }
  for (let i = 0; i < w * h * 1.4; i++) { const px = rnd() * c.width, py = rnd() * c.height; x.fillStyle = CREAM; x.beginPath(); x.arc(px, py, 4.5, 0, 7); x.fill(); x.fillStyle = rnd() < .5 ? '#E8452C' : '#F2B544'; x.beginPath(); x.arc(px, py, 2, 0, 7); x.fill(); }
  return tex(c);
}
function strataTexture() {
  const c = canvas(256, 128), x = c.getContext('2d');
  ['#7A5038', '#6B4632', '#5C3D2A', '#4F3224'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, i * 30 + 4); for (let px = 0; px <= 256; px += 16) x.lineTo(px, i * 30 + 4 + Math.sin(px * .07 + i * 2) * 5); x.lineTo(256, 128); x.lineTo(0, 128); x.fill(); });
  x.fillStyle = 'rgba(30,18,12,.3)'; const r = mulberry(4); for (let i = 0; i < 50; i++) { x.beginPath(); x.arc(r() * 256, 20 + r() * 108, 1.5 + r() * 3, 0, 7); x.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function plankTexture() {
  const c = canvas(512, 384), x = c.getContext('2d'), r = mulberry(11);
  for (let i = 0; i < 8; i++) { x.fillStyle = ['#9A6644', '#8A5A3A', '#A06C48', '#93613F'][i % 4]; x.fillRect(i * 64, 0, 64, 384); x.fillStyle = '#5C3A26'; x.fillRect(i * 64, 0, 3, 384); for (let j = 0; j < 6; j++) { x.strokeStyle = 'rgba(60,36,22,.25)'; x.lineWidth = 1.5; x.beginPath(); const px = i * 64 + 8 + r() * 48; x.moveTo(px, 0); x.bezierCurveTo(px + 6, 120, px - 6, 260, px + 3, 384); x.stroke(); } if (r() < .7) { x.fillStyle = '#5C3A26'; x.fillRect(i * 64, 100 + r() * 180, 64, 3); } }
  return tex(c);
}
// Capa de fondo: recorte de papel con borde crema y siluetas (torii, pagoda, copas de árbol)
function ridge({ seed, peaks, base = 140, amp = 90, fill, extras = '' }) {
  const W = 1024, H = 384, c = canvas(W, H), x = c.getContext('2d'), rnd = mulberry(seed);
  const pts = []; for (let i = 0; i <= peaks; i++) pts.push([i / peaks * W, base - rnd() * amp]);
  const path = () => {
    x.beginPath(); x.moveTo(0, H); x.lineTo(0, pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const [px, py] = pts[i], [qx, qy] = pts[i - 1]; x.quadraticCurveTo((px + qx) / 2, Math.min(py, qy) - 18 * rnd(), px, py); }
    x.lineTo(W, H); x.closePath();
  };
  if (extras.includes('trees')) for (let i = 0; i < 22; i++) { const px = rnd() * W, py = base - 10 - rnd() * 40, rr = 18 + rnd() * 26; x.fillStyle = CREAM; x.beginPath(); x.arc(px, py, rr + 4, 0, 7); x.fill(); x.fillStyle = fill; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill(); }
  path(); x.globalAlpha = .55; x.strokeStyle = CREAM; x.lineWidth = 5; x.stroke(); x.globalAlpha = 1; path(); x.fillStyle = fill; x.fill();
  if (extras.includes('torii')) { const tx = W * .7, ty = base - 70; x.fillStyle = '#E8452C'; x.fillRect(tx, ty, 10, 72); x.fillRect(tx + 58, ty, 10, 72); x.fillRect(tx - 12, ty - 10, 92, 11); x.fillRect(tx - 2, ty + 10, 72, 6); }
  if (extras.includes('pagoda')) { const px = W * .2, py = base - 30; x.fillStyle = '#2A2350'; for (let i = 0; i < 4; i++) { const w = 70 - i * 14, y = py - i * 26; x.beginPath(); x.moveTo(px - w / 2 - 10, y); x.lineTo(px + w / 2 + 10, y); x.lineTo(px + w / 2 - 4, y - 12); x.lineTo(px - w / 2 + 4, y - 12); x.fill(); x.fillRect(px - w / 2 + 8, y - 26, w - 16, 14); } x.fillRect(px - 2, py - 124, 4, 22); }
  if (extras.includes('temple')) { x.fillStyle = '#200D18'; x.beginPath(); x.moveTo(W * .25, base); x.lineTo(W * .3, base - 60); x.lineTo(W * .7, base - 60); x.lineTo(W * .75, base); x.fill(); x.beginPath(); x.moveTo(W * .2, base - 56); x.quadraticCurveTo(W * .5, base - 76, W * .8, base - 56); x.lineTo(W * .72, base - 100); x.lineTo(W * .28, base - 100); x.fill(); }
  return tex(c);
}

// ---------- Utilería ----------
const L = (col, extra = {}) => new THREE.MeshLambertMaterial({ color: col, ...extra });
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
function roundedShape(W, D, r) {
  const s = new THREE.Shape(), x0 = -W / 2, z0 = -D / 2;
  s.moveTo(x0 + r, z0); s.lineTo(x0 + W - r, z0); s.quadraticCurveTo(x0 + W, z0, x0 + W, z0 + r); s.lineTo(x0 + W, z0 + D - r);
  s.quadraticCurveTo(x0 + W, z0 + D, x0 + W - r, z0 + D); s.lineTo(x0 + r, z0 + D); s.quadraticCurveTo(x0, z0 + D, x0, z0 + D - r); s.lineTo(x0, z0 + r); s.quadraticCurveTo(x0, z0, x0 + r, z0);
  return s;
}
function slab(W, D, r, depth, mats) { const g = new THREE.ExtrudeGeometry(roundedShape(W, D, r), { depth, bevelEnabled: false, curveSegments: 8 }); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mats); m.receiveShadow = true; return m; }
function topUV(m, W, D) { const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(p.getY(i)) < .001) uv.setXY(i, (p.getX(i) + W / 2) / W, 1 - (p.getZ(i) + D / 2) / D); }

function prop(t, w, h) {
  const g = new THREE.Group(), u = { light: null, flame: null };
  const stone = L('#B8AE9C'), dark = L('#3A2F2A'), red = L('#E8452C'), wood = L('#7A4E32');
  if (t === 'lantern') {
    g.add(mesh(new THREE.BoxGeometry(.42, .1, .42), stone, 0, .05), mesh(new THREE.CylinderGeometry(.07, .09, .32, 8), stone, 0, .26), mesh(new THREE.BoxGeometry(.3, .24, .3), stone, 0, .52));
    const win = new THREE.Mesh(new THREE.BoxGeometry(.32, .12, .2), new THREE.MeshBasicMaterial({ color: '#FFD27A' })); win.position.y = .52; g.add(win);
    const roof = mesh(new THREE.ConeGeometry(.3, .16, 4), L('#8B8273'), 0, .72); roof.rotation.y = Math.PI / 4; g.add(roof, mesh(new THREE.SphereGeometry(.04, 8, 6), stone, 0, .82));
    u.light = { y: .55, color: '#FFB35A', power: 1.8 };
  } else if (t === 'pine') {
    g.add(mesh(new THREE.CylinderGeometry(.06, .09, .4, 6), wood, 0, .2));
    [[.42, .4, .45], [.34, .36, .7], [.24, .3, .92]].forEach(([r, hh, y]) => g.add(mesh(new THREE.ConeGeometry(r, hh, 7), L('#2F6B3A'), 0, y)));
  } else if (t === 'pond') {
    const water = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .04, 32), new THREE.MeshPhongMaterial({ color: '#2F7DC0', shininess: 90, specular: '#BFE3FF' }));
    water.scale.set(w * .9, 1, h * .85); water.position.y = .02; water.receiveShadow = true; g.add(water);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.5, .04, 6, 32), L(CREAM)); rim.rotation.x = Math.PI / 2; rim.scale.set(w * .9, h * .85, 1); rim.position.y = .04; g.add(rim);
    const rnd = mulberry(3); for (let i = 0; i < 6; i++) { const a = rnd() * 7; g.add(mesh(new THREE.DodecahedronGeometry(.07 + rnd() * .05), L('#8E8778'), Math.cos(a) * w * .47, .05, Math.sin(a) * h * .44)); }
  } else if (t === 'shrine') {
    const hd = honden(); hd.scale.setScalar(1.05); g.add(hd);
    u.light = { y: .7, z: .7, color: '#FFB35A', power: 1.2 };
  } else if (t === 'bell') {
    g.add(mesh(new THREE.BoxGeometry(.08, .9, .08), wood, -.32, .45), mesh(new THREE.BoxGeometry(.08, .9, .08), wood, .32, .45), mesh(new THREE.BoxGeometry(.85, .08, .12), dark, 0, .92));
    g.add(mesh(new THREE.LatheGeometry([[0, 0], [.2, .02], [.19, .12], [.15, .3], [.08, .38], [0, .4]].map(([x, y]) => new THREE.Vector2(x, y)), 16), L('#D9A93A'), 0, .45));
  } else if (t === 'torii') {
    g.add(mesh(new THREE.CylinderGeometry(.06, .07, 1.2, 10), red, -.62, .6), mesh(new THREE.CylinderGeometry(.06, .07, 1.2, 10), red, .62, .6));
    g.add(mesh(new THREE.BoxGeometry(1.7, .1, .16), dark, 0, 1.24), mesh(new THREE.BoxGeometry(1.5, .08, .12), red, 0, 1.15), mesh(new THREE.BoxGeometry(1.36, .07, .09), red, 0, .96));
  } else if (t === 'brazier') {
    [0, 2.1, 4.2].forEach(a => g.add(mesh(new THREE.CylinderGeometry(.025, .025, .3, 5), dark, Math.cos(a) * .16, .15, Math.sin(a) * .16)));
    g.add(mesh(new THREE.CylinderGeometry(.3, .16, .18, 12), L('#4A4038'), 0, .38));
    const f = new THREE.Mesh(new THREE.ConeGeometry(.17, .42, 8), new THREE.MeshBasicMaterial({ color: '#FFA24A' })); f.position.y = .66;
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(.09, .26, 8), new THREE.MeshBasicMaterial({ color: '#FFE08A' })); f2.position.y = .6; g.add(f, f2);
    u.flame = [f, f2]; u.light = { y: .7, color: '#FF7A3A', power: 1.4, always: true };
  } else if (t === 'stone') {
    const r = mulberry(w * 13 + 5); for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(.24 + r() * .08, .26 + r() * .08, .05, 8), L(['#C2BAA8', '#B3AB98', '#CBC4B2'][i]), (r() - .5) * .5, .025, (r() - .5) * .5));
  } else if (t === 'rock') {
    g.add(mesh(new THREE.DodecahedronGeometry(.32, 0), new THREE.MeshLambertMaterial({ color: '#8E8778', flatShading: true }), 0, .2), mesh(new THREE.DodecahedronGeometry(.18, 0), new THREE.MeshLambertMaterial({ color: '#7A7468', flatShading: true }), .3, .1, .15));
    g.add(mesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshLambertMaterial({ color: '#6E9A4A', flatShading: true }), -.05, .42, 0)).children; g.children[g.children.length - 1].scale.set(1.2, .35, 1);
  } else if (t === 'shrub') { g.add(bush(1.3, 7));
  } else if (t === 'flowers') {
    const fm = new THREE.MeshLambertMaterial({ map: flowerTex(), alphaTest: .5, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: flowerTex(), emissiveIntensity: .35 });
    g.add(mesh(new THREE.CylinderGeometry(.42, .44, .08, 10), L('#6B4A32'), 0, .04));
    [[-.18, -.1], [.18, -.05], [0, .15], [-.05, -.2], [.2, .18]].forEach(([x, z]) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(.38, .38), fm); f.position.set(x, .26, z); g.add(f); });
  } else if (t === 'fence') { g.add(fence(1.1));
  } else if (t === 'bamboo') {
    const r = mulberry(4); for (let i = 0; i < 6; i++) { const h = 1 + r() * .8, m = mesh(new THREE.CylinderGeometry(.04, .045, h, 6), L(['#7FB04A', '#6E9E3E', '#8CBF56'][i % 3]), (r() - .5) * .5, h / 2, (r() - .5) * .5); m.rotation.z = (r() - .5) * .12; g.add(m); g.add(mesh(new THREE.ConeGeometry(.12, .25, 4), L('#6E9E3E'), m.position.x, h, m.position.z)); }
  } else if (t === 'tree') { const tr = tree('pine', 1.25, 21); g.add(tr); u.canopy = tr.userData.canopy;
  } else if (t === 'sakura') { const tr = tree('sakura', 1.9, 9); g.add(tr); u.canopy = tr.userData.canopy;
  } else if (t === 'altar') {
    g.add(hokora()); u.smoke = [];
    for (let i = 0; i < 5; i++) { const sm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dotTex(), transparent: true, depthWrite: false, color: '#E8E4F0' })); sm.userData = { x: .18, y: .3, z: .3, k: i / 5, p: i }; g.add(sm); u.smoke.push(sm); }
    u.light = { y: .45, z: .3, color: '#FFC27A', power: .8 };
  } else if (t === 'house') { g.add(house(3)); g.scale.setScalar(1.35); u.light = { y: .5, z: .6, color: '#FFC27A', power: 1 };
  } else if (t === 'pagoda') { g.add(pagoda()); g.scale.setScalar(1.05); u.light = { y: .4, z: .6, color: '#FFB35A', power: 1 };
  } else {
    g.add(mesh(new THREE.BoxGeometry(.62, .12, .46), L('#3A3F4B'), 0, .06));
    const well = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .02, 16), new THREE.MeshPhongMaterial({ color: '#0E0C1C', shininess: 120 })); well.position.set(0, .125, .05); g.add(well);
    g.add(mesh(new THREE.BoxGeometry(.08, .08, .3), L('#16132A'), .22, .16, 0));
  }
  return { g, u };
}
// Mata de pasto de papel (billboard) para decorar los bordes
let _tuft;
function tuftTex() {
  if (_tuft) return _tuft;
  const c = canvas(64), x = c.getContext('2d');
  const blades = () => { x.beginPath(); [[14, 56, 8, 18], [24, 58, 22, 8], [32, 58, 34, 4], [40, 58, 46, 10], [50, 56, 58, 20]].forEach(([a, b, cx, cy]) => { x.moveTo(a - 4, b); x.quadraticCurveTo(cx - 2, cy + 20, cx, cy); x.quadraticCurveTo(cx + 4, cy + 22, a + 4, b); }); x.closePath(); };
  blades(); x.strokeStyle = CREAM; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke(); blades(); x.fillStyle = '#5E9A4A'; x.fill();
  return _tuft = tex(c);
}

// Sombras falsas en UN solo draw call: cada objeto con sombra escribe (x, y, z, ancho, fondo, opacidad) y el lote las dibuja instanciadas con la misma textura radial
function makeBlobBatch(cap = 200) {
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const op = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); geo.setAttribute('aOp', op);
  const mat = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOp;\nvarying float vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = aOp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOp;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= vOp;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData.keepGeo = true;
  const B = { mesh, n: 0, cap, add(x, y, z, sx, sz, o) { if (B.n >= cap) return; const a = mesh.instanceMatrix.array, i = B.n * 16; a[i] = sx; a[i + 1] = a[i + 2] = a[i + 3] = a[i + 4] = 0; a[i + 5] = 1; a[i + 6] = a[i + 7] = a[i + 8] = 0; a[i + 9] = 0; a[i + 10] = sz; a[i + 11] = 0; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1; op.array[B.n++] = o; },
    flush() { mesh.count = B.n; mesh.instanceMatrix.needsUpdate = true; op.needsUpdate = true; } };
  return B;
}
// Lámina de papel (la sombra es una mancha suave del lote blobBatch, sin mapa de sombras)
function makeSprite(svg, size, id) {
  const map = paperTexture(svg), geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: .5, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: .42 });
  const sp = new THREE.Mesh(geo, mat); sp.castShadow = true;
  sp.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5 });
  sp.scale.setScalar(size); sp.position.y = -.05 * size; sp.userData.id = id;
  const blob = { x: 0, z: 0, sx: size * .62, sz: size * .3, op: 1 }; // sombra falsa: se dibuja en el lote compartido (blobBatch)
  const group = new THREE.Group(); group.add(sp);
  return { group, sprite: sp, blob, size, ph: Math.random() * 7, squash: 0, hop: 0, flip: 1, flash: 0, base: new THREE.Vector3() };
}
// Animación común: respirar, aplastarse al tocarla, saltar
function animSprite(o, t, dt, moving = false) {
  o.squash = Math.max(0, o.squash - dt * 3); o.hop = Math.max(0, o.hop - dt * 2.2); o.flash = Math.max(0, o.flash - dt * 2.5);
  const s = o.size, breath = o.still ? 0 : Math.sin(t * 2.4 + o.ph) * .025, step = moving ? Math.abs(Math.sin(t * 9 + o.ph)) * .06 : 0;
  const sq = Math.sin(o.squash * Math.PI) * .22, jump = Math.sin(o.hop * Math.PI) * .35 * s;
  o.sprite.scale.set(s * (1 - breath + sq) * o.flip, s * (1 + breath - sq), 1);
  o.sprite.position.y = -.05 * s + step * s + jump;
  o.sprite.rotation.z = moving ? Math.sin(t * 9 + o.ph) * .05 : 0;
  o.blob.op = 1 - jump * .7;
  return jump;
}

// Cielo degradado + capas de papel de fondo
function makeSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float vy; void main(){ float t = smoothstep(-.15,.45,vy); gl_FragColor = vec4(mix(bot, top, t),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  scene.add(sky); return sky;
}
function makeLayers(scene, defs) {
  return defs.map(d => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.w * .375), new THREE.MeshBasicMaterial({ map: ridge(d), transparent: true, depthWrite: false, fog: false }));
    m.position.set(d.x || 0, d.y, d.z); m.userData.fade = d.fade || 0; scene.add(m); return m;
  });
}

// ---------- Motor ----------
function engine() {
  if (E) return E;
  // powerPreference 'default': en móviles 'high-performance' sólo sube reloj/temperatura (el navegador ya usa la única GPU); en portátiles con dos GPU deja elegir al sistema.
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  // Sin shadowMap: las sombras son manchas suaves (blobTex) bajo cada objeto. El mapa de 2048² con ~1700 casters era el mayor coste de GPU.
  renderer.info.autoReset = false; // la pasada del clima añade otro render(); se reinicia a mano una vez por cuadro
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = 'stage-canvas';
  E = { renderer, ray: (() => { const r = new THREE.Raycaster(); r.layers.enableAll(); return r; })(), raf: 0, worlds: {}, active: null, t0: performance.now(), dprCap: 2, qi: 0, qSum: 0, qN: 0, qT: 0, qGood: 0, qBad: 0, qHold: 0, next: 0, readyQ: [] };
  applyDpr();
  const el = renderer.domElement; let down = null; const pts = new Map(); let pinch0 = 0;
  const rayAt = e => { const r = el.getBoundingClientRect(); E.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), E.W.camera); return E.ray; };
  const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture(e.pointerId);
    if (pts.size === 2) { pinch0 = gap(); E.W?.pinchStart?.(); if (down) { clearTimeout(down.lp); if (down.grab) E.W.grabEnd(); down.grab = false; down.moved = true; down.pinch = true; } E.W?.dragEnd?.(); return; }
    down = { x: e.clientX, y: e.clientY, moved: false }; E.W?.dragStart?.();
    if (E.W?.paintMode) E.W.paint(rayAt(e));
    else if (E.W?.grab?.(rayAt(e))) down.grab = true;
    else if (E.W?.longPress) { const ev = { clientX: e.clientX, clientY: e.clientY }; down.lp = setTimeout(() => { if (down && !down.moved && pts.size === 1) { down.long = true; E.W.longPress(rayAt(ev)); } }, 480); }
  });
  el.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2) { if (pinch0) E.W?.pinch?.(gap() / pinch0); return; }
    if (!down || down.pinch) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 8) down.moved = true;
    if (down.moved) clearTimeout(down.lp);
    if (down.grab) { if (down.moved) E.W.grabMove(rayAt(e)); return; }
    if (E.W?.paintMode) { if (down.moved) E.W.paint(rayAt(e)); return; }
    E.W?.drag?.(dx, dy);
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (pts.size) return;
    if (down) clearTimeout(down.lp);
    if (down?.grab) { if (down.moved) E.W.grabEnd(); else { E.W.grabbing = null; if (e.type === 'pointerup') tap(e); } }
    else if (e.type === 'pointerup' && down && !down.moved && !down.long) tap(e);
    down = null; E.W?.dragEnd?.();
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { if (!E.W?.zoomBy) return; e.preventDefault(); E.W.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  addEventListener('resize', () => E.host && resize());
  return E;
}
function attach(host, W) {
  engine(); E.W = W; E.active = W.name; E.host = host;
  const ov = host.querySelector('.stage-ov');
  if (ov !== E.ovEl) { // etiquetas ancladas: la lista se guarda y se rehace sólo cuando cambian (antes se buscaba en cada cuadro)
    E.ovMo?.disconnect(); E.ovEl = ov; E.anchors = null;
    if (ov) { E.ovMo = new MutationObserver(() => { E.anchors = null; }); E.ovMo.observe(ov, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-anchor'] }); }
  }
  if (host.firstChild !== E.renderer.domElement) host.prepend(E.renderer.domElement); resize();
  if (!E.raf) loop();
}
function resize() {
  const w = E.host.clientWidth || 360, h = E.host.clientHeight || 600;
  E.renderer.setSize(w, h, false); E.w = w; E.h = h;
  Object.values(E.worlds).forEach(W => { W.camera.aspect = w / h; W.camera.updateProjectionMatrix(); W.onResize?.(w, h); });
}
function tap(e) {
  const r = E.renderer.domElement.getBoundingClientRect();
  E.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), E.W.camera);
  E.W.tap(E.ray);
}
// Toque preciso: sólo cuenta si cae sobre el dibujo (no sobre la parte transparente del recorte)
function opaqueAt(h) {
  const img = h.object.material?.map?.image; if (!img?.getContext || !h.uv) return true;
  const x = Math.min(img.width - 1, Math.max(0, h.uv.x * img.width | 0)), y = Math.min(img.height - 1, Math.max(0, (1 - h.uv.y) * img.height | 0));
  try { return img.getContext('2d').getImageData(x, y, 1, 1).data[3] > 60; } catch { return true; }
}
function hitItem(W, ray) {
  const hits = ray.intersectObjects([...W.items.values()].map(o => o.group), true).filter(h => h.object.userData.id);
  return (hits.find(opaqueAt) || hits[0])?.object.userData.id;
}
export function screenOf(id, W = E?.W, foot = false) {
  const o = W?.items.get(id); if (!o) return null;
  const v = new THREE.Vector3(); o.sprite ? o.sprite.getWorldPosition(v) : o.group.getWorldPosition(v);
  v.y += foot ? 0 : (o.size || 1) * .95; v.project(W.camera);
  return { x: (v.x + 1) / 2 * E.w, y: (1 - v.y) / 2 * E.h };
}
function loop() {
  E.raf = requestAnimationFrame(loop);
  if (!E.renderer.domElement.isConnected) { cancelAnimationFrame(E.raf); E.raf = 0; return; }
  if (document.hidden) return;
  if (E.readyQ.length) readyTick(); // alguien espera el primer cuadro completo
  let cap = renderPol ? renderPol() : 60; // 0 = el lienzo está tapado por un panel opaco: no se actualiza ni se dibuja; 30 = inicio/pausa/fin
  if (!cap && E.readyQ.length) { // tapado (splash, telón, panel) pero alguien espera el primer cuadro completo: se dibuja igual, sin gastar de más
    if (E.readyQ.every(q => q.d) && !texturesReady()) return; // ya hubo un cuadro (armó el horizonte y la ventana visible): espera a las texturas sin redibujar
    cap = 60;
  }
  if (!cap) return;
  const now = performance.now();
  if (cap < 60) { if (now - (E.lastDraw || 0) < 1000 / cap - 4) return; }
  else { if (now < E.next - 1.5) return; E.next = Math.max(E.next + 1000 / 60, now - 1000 / 60); } // tope de 60 fps: en pantallas de 120 Hz (ProMotion) se salta un cuadro de cada dos
  adaptQuality(cap, now, now - (E.lastDraw || now)); E.lastDraw = now;
  drawFrame();
}
// Un cuadro: actualiza el mundo, ubica las etiquetas ancladas y dibuja (lo usan el bucle y sceneReady)
function drawFrame() {
  const t = (performance.now() - E.t0) / 1000, dt = Math.min(.05, t - (E.last || t)); E.last = t;
  E.W.update(t, dt);
  if (E.ovEl) {
    const A = E.anchors ||= [...E.ovEl.querySelectorAll('[data-anchor]')];
    for (const el of A) {
      const foot = 'foot' in el.dataset, p = screenOf(el.dataset.anchor, E.W, foot); if (!p) { el.style.display = 'none'; continue; }
      el.style.display = ''; el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, ${foot ? '4px' : '-100%'})`;
    }
  }
  if (E.W.tb) tileBatchFlush(E.W);
  const r0 = E.renderer; r0.info.reset();
  if (E.W.bg) { const r = E.renderer; r.autoClear = false; r.clear(); r.render(E.W.bg.scene, E.W.bg.cam); r.clearDepth(); r.render(E.W.scene, E.W.camera); r.autoClear = true; }
  else E.renderer.render(E.W.scene, E.W.camera);
  if (E.W.opts?.runner) spriteBatchFlush(E.W); // para el próximo cuadro (usa las posiciones recién calculadas)
  renderWeather(t);
  if (E.readyQ.length) { const ok = texturesReady(); E.readyQ.forEach(q => { q.d = true; q.n = ok ? q.n + 1 : 0; }); }
}
// ── Primer cuadro completo ──
// sceneReady(): se resuelve cuando las láminas de papel a la vista ya están horneadas y subidas a la GPU y ya se dibujó (y presentó) un cuadro con ellas.
// Así el inicio no aparece con recortes en blanco ni a medio dibujar. maxMs: tope por si alguna textura no llega nunca.
export function sceneReady(maxMs = 3000) {
  if (!E?.W) return Promise.resolve(false);
  return new Promise(res => E.readyQ.push({ res, end: performance.now() + maxMs, n: 0 }));
}
function texturesReady() {
  const W = E.W, pend = m => { const t = m?.map; return !!t && t.userData.paper && !t.userData.ok; };
  for (const o of W.items.values()) if (o.group.visible && o.mon && o.sprite && pend(o.sprite.material)) return false;
  const U = W.look?.userData; if (U) for (const m of [...(U.far || []), ...(U.props || [])]) if (pend(m.material)) return false;
  return true;
}
function readyTick() {
  const now = performance.now();
  E.readyQ = E.readyQ.filter(q => { const done = q.n >= 1 || now > q.end; if (done) q.res(q.n >= 1); return !done; }); // n ≥ 1: el cuadro completo ya se dibujó en una vuelta anterior (ya está en pantalla)
}
// Calidad adaptativa: promedio del tiempo entre cuadros dibujados en ventanas de ~2 s (sólo a 60 fps, no en menú/pausa).
// Antes bajaba con > 20 ms (= 50 fps, y en el iPhone eso pasa por cualquier tirón suelto) hasta pixelRatio 1, que en una pantalla
// 3x se ve pixelado, y casi nunca volvía a subir. Ahora: baja sólo si va de verdad lento (> 24 ms ≈ 42 fps) dos ventanas seguidas,
// escalones más suaves y piso 1.5 en pantallas retina; sube tras ~6 s holgados (≤ 19 ms), y si al subir vuelve a ir lento espera 30 s.
const DPR_STEPS = [2, 1.75, 1.5, 1.25, 1];
const DPR_PISO = () => ((devicePixelRatio || 1) >= 2 ? 1.5 : 1); // en retina nunca por debajo de 1.5 (se ve pixelado)
function applyDpr() {
  const r = E.renderer, pr = Math.max(Math.min(DPR_PISO(), devicePixelRatio || 1, E.dprCap), Math.min(devicePixelRatio || 1, E.dprCap, DPR_STEPS[E.qi]));
  if (Math.abs(r.getPixelRatio() - pr) > .01) { r.setPixelRatio(pr); }
}
export function qualityInfo() { return { dpr: E.renderer.getPixelRatio(), step: E.qi, avg: E.qLast }; }
export function setDprCap(c) { if (E.dprCap !== c) { E.dprCap = c; applyDpr(); } }
function adaptQuality(cap, now, dtf) {
  if (cap < 60 || dtf > 120 || dtf <= 0) { E.qSum = E.qN = 0; E.qT = now; return; } // pausas, pestaña oculta, cambios de panel: no cuentan
  E.qSum += dtf; E.qN++;
  if (now - E.qT < 2000 || E.qN < 20) return;
  const avg = E.qSum / E.qN; E.qLast = avg; E.qSum = E.qN = 0; E.qT = now;
  const eff = i => Math.max(Math.min(DPR_PISO(), devicePixelRatio || 1, E.dprCap), Math.min(devicePixelRatio || 1, E.dprCap, DPR_STEPS[i]));
  if (avg > 24) { E.qGood = 0; if (++E.qBad < 2) return; E.qBad = 0; // dos ventanas lentas seguidas: un tirón suelto no baja la calidad
    let j = E.qi + 1; while (j < DPR_STEPS.length && eff(j) > eff(E.qi) - .001) j++; if (j < DPR_STEPS.length) { if (E.qUp) E.qHold = now + 30000; E.qi = j; E.qUp = false; applyDpr(); } }
  else { E.qBad = 0; if (avg <= 19) { if (++E.qGood >= 3 && E.qi > 0 && now > E.qHold) { E.qi--; E.qUp = true; E.qGood = 0; applyDpr(); } } else E.qGood = 0; }
}
// ---------- Clima de pantalla (nieve, hojas, pétalos, burbujas, brasas, farolillos, viento de arena) ----------
// Antes eran <i> con animaciones CSS sobre el lienzo; ahora es UN InstancedMesh en una pasada 2D tras la escena. Toda la animación vive en el vertex shader
// (mismos keyframes que el CSS: caída/subida en 3 tramos con vaivén y giro, grano y ráfagas en línea recta), así que no cuesta nada de CPU por cuadro.
let wxList = null, wxObj = null;
export function setWeather(list) { wxList = list && list.length ? list : null; if (wxObj) { wxObj.mesh.geometry.dispose(); wxObj.mesh.material.dispose(); wxObj = null; } }
const hex = c => { const v = c.replace('#', ''), n = k => parseInt(v.slice(k, k + 2), 16) / 255; return [n(0), n(2), n(4), v.length > 6 ? n(6) : 1]; };
function buildWeather(list) {
  const n = list.length, A = k => new Float32Array(n * k), P = A(4), Q = A(4), C = A(4), Rr = A(4);
  list.forEach((p, i) => {
    const [r, g, b, a] = hex(p.col); P.set([p.k, p.x, p.w, p.h], i * 4); Q.set([p.dur, p.delay, p.sway || 0, p.op * a], i * 4); C.set([r, g, b, 0], i * 4); Rr.set(p.rad || [.5, .5, .5, .5], i * 4);
  });
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = n;
  [['aP', P], ['aQ', Q], ['aC', C], ['aR', Rr]].forEach(([k, v]) => geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4)));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `attribute vec4 aP; attribute vec4 aQ; attribute vec4 aC; attribute vec4 aR; uniform float uT; uniform vec2 uRes;
      varying vec2 vUv; varying vec4 vC; varying vec4 vR; varying vec3 vI;
      void main(){
        float k = aP.x, w = aP.z, h = aP.w, W = uRes.x, H = uRes.y, u = fract((uT + aQ.y) / aQ.x), sw = aQ.z, rot = 0.; vec2 c;
        if (k < .5) { vec2 b = vec2(aP.y * W, -24.) + .5 * vec2(w, h); float f = u < .5 ? u * 2. : u * 2. - 1.;
          vec2 d0 = u < .5 ? vec2(0.) : vec2(sw, .55 * H), d1 = u < .5 ? vec2(sw, .55 * H) : vec2(-.4 * sw, 1.12 * H);
          c = b + mix(d0, d1, f); rot = mix(u < .5 ? 0. : 3.14159, u < .5 ? 3.14159 : 6.28318, f); }
        else if (k < 1.5) { vec2 b = vec2(aP.y * W, H + 24. - h) + .5 * vec2(w, h); float f = u < .5 ? u * 2. : u * 2. - 1.;
          vec2 d0 = u < .5 ? vec2(0.) : vec2(sw, -.55 * H), d1 = u < .5 ? vec2(sw, -.55 * H) : vec2(-.4 * sw, -1.12 * H);
          c = b + mix(d0, d1, f); rot = mix(u < .5 ? 0. : .6981, u < .5 ? .6981 : -.5236, f); }
        else if (k < 2.5) { vec2 b = vec2(-12., aP.y * H) + .5 * vec2(w, h); c = b + vec2(1.15 * W * u, sw * u); rot = 5.236 * u; }
        else { w = .6 * W; vec2 b = vec2(-.6 * W, aP.y * H) + .5 * vec2(w, h); c = b + vec2(2.8 * W * u, -30. * u); }
        vec2 l = position.xy * vec2(w, h), q = c + vec2(l.x * cos(rot) - l.y * sin(rot), l.x * sin(rot) + l.y * cos(rot));
        gl_Position = vec4(q.x / W * 2. - 1., 1. - q.y / H * 2., 0., 1.);
        vUv = position.xy + .5; vC = vec4(aC.rgb, aQ.w); vR = aR; vI = vec3(k, min(w, h), 0.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vC; varying vec4 vR; varying vec3 vI;
      void main(){
        vec2 p = vUv; float a;
        if (vI.x > 2.5) { a = (p.x < .4 ? p.x / .4 : (1. - p.x) / .6) * (1. - smoothstep(.35, .5, abs(p.y - .5))); }
        else { bool L = p.x < .5, T = p.y < .5; float r = L ? (T ? vR.x : vR.w) : (T ? vR.y : vR.z);
          bool inC = (L ? p.x < r : p.x > 1. - r) && (T ? p.y < r : p.y > 1. - r);
          vec2 cc = vec2(L ? r : 1. - r, T ? r : 1. - r); float d = inC ? r - length(p - cc) : 1.;
          a = clamp(d * vI.y + .5, 0., 1.); }
        gl_FragColor = vec4(vC.rgb, a * vC.a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return { scene, mesh, cam: new THREE.Camera() };
}
function renderWeather(t) {
  if (!wxList) return; wxObj ||= buildWeather(wxList);
  const u = wxObj.mesh.material.uniforms; u.uT.value = t; u.uRes.value.set(E.w || 360, E.h || 600);
  const r = E.renderer; r.autoClear = false; r.clearDepth(); r.render(wxObj.scene, wxObj.cam); r.autoClear = true;
}
let renderPol = null;
export function renderPolicy(fn) { renderPol = fn; }
// ── Galería de ciudades (index.html?galeria) ──
// cambiarEscenario: reemplaza el escenario de fondo (monumento, horizonte, FORE, adornos) por el de otro destino sin recargar la partida
export function cambiarEscenario(theme) { const W = E?.worlds.sanct, R = W?.opts.runner; if (!R) return;
  Object.assign(R, { fx: theme.id, look: theme.look, landmark: theme.art || null, lmScale: theme.lmScale || 1, lmX: theme.lmX || 0, fore: theme.fore || null });
  if (W.look) { W.scene.remove(W.look); W.look = null; } }
// capturaEscena: dibuja un cuadro ya mismo y devuelve el lienzo como imagen (JPEG). Se llama en la misma tarea que el render (sin preserveDrawingBuffer)
export function capturaEscena(q = .82) { if (!E?.W) return null; const t = (performance.now() - E.t0) / 1000; E.W.update(t, 0);
  const r = E.renderer; r.autoClear = false; r.clear(); if (E.W.bg) { r.render(E.W.bg.scene, E.W.bg.cam); r.clearDepth(); } r.render(E.W.scene, E.W.camera); r.autoClear = true;
  return r.domElement.toDataURL('image/jpeg', q); }
export function poke(id) { const o = E?.W?.items.get(id); if (o) o.squash = 1; }
export function hopAll(p = .3) { E?.W?.items.forEach(o => o.sprite && Math.random() < p && (o.hop = 1)); }

// =====================================================================
// SANTUARIO · una isla habitable que crece por etapas
// =====================================================================
const T = 1.25; // tamaño de una casilla en el mundo
function cliffTexture() {
  const c = canvas(256, 128), x = c.getContext('2d'), r = mulberry(31);
  x.fillStyle = '#5E584E'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 46; i++) { const w = 22 + r() * 40, h = 14 + r() * 26, px = r() * 256, py = r() * 128; x.fillStyle = ['#7A7468', '#6E685C', '#857E70', '#68625A'][i % 4]; x.beginPath(); x.roundRect(px - w / 2, py - h / 2, w, h, 6); x.fill(); x.strokeStyle = 'rgba(30,26,22,.35)'; x.lineWidth = 2; x.stroke(); }
  x.fillStyle = '#5E8A48'; x.fillRect(0, 0, 256, 7); for (let px = 0; px < 256; px += 8) { x.beginPath(); x.moveTo(px, 6); x.lineTo(px + 4, 12 + r() * 8); x.lineTo(px + 8, 6); x.fill(); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function plazaTexture(w, h, wild) {
  const P = 100, c = canvas(Math.round(w * P), Math.round(h * P)), x = c.getContext('2d'), r = mulberry(17), W0 = c.width, H0 = c.height;
  // base de tierra con borde irregular (círculos superpuestos): se funde con el pasto
  x.fillStyle = wild ? '#A49A6E' : '#BDB29A';
  x.beginPath(); x.roundRect(W0 * .1, H0 * .12, W0 * .8, H0 * .76, 60); x.fill();
  for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, px = W0 / 2 + Math.cos(a) * W0 * (.36 + r() * .08), py = H0 / 2 + Math.sin(a) * H0 * (.34 + r() * .08); x.beginPath(); x.arc(px, py, 20 + r() * 34, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-atop';
  const n = Math.round(w * h * (wild ? 3 : 8));
  for (let i = 0; i < n; i++) {
    const px = r() * W0, py = r() * H0, rr = 16 + r() * 20, k = 5 + (r() * 3 | 0);
    x.beginPath(); for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2 + r() * .4, d = rr * (.75 + r() * .3); x[j ? 'lineTo' : 'moveTo'](px + Math.cos(a) * d, py + Math.sin(a) * d * .8); } x.closePath();
    x.fillStyle = ['#D8D0BE', '#CCC4B0', '#E2DBCA', '#C4BCA8'][i % 4]; x.fill(); x.strokeStyle = 'rgba(90,78,60,.35)'; x.lineWidth = 3; x.stroke();
  }
  x.fillStyle = wild ? 'rgba(110,160,80,.6)' : 'rgba(110,160,80,.28)';
  for (let i = 0; i < w * h * (wild ? 16 : 5); i++) { x.beginPath(); x.ellipse(r() * W0, r() * H0, 10 + r() * 20, 6 + r() * 10, r() * 3, 0, 7); x.fill(); }
  return tex(c);
}
let _flower;
function flowerTex() {
  if (_flower) return _flower;
  const c = canvas(64), x = c.getContext('2d'), r = mulberry(5);
  const spots = [[20, 40, '#FFFFFF'], [36, 30, '#FFB8C8'], [46, 44, '#F2D45A'], [28, 50, '#FFFFFF'], [40, 52, '#FFB8C8']];
  spots.forEach(([px, py]) => { x.fillStyle = CREAM; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); });
  spots.forEach(([px, py, col]) => { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.fillStyle = col; x.beginPath(); x.arc(px + Math.cos(a) * 3.5, py + Math.sin(a) * 3.5, 3.4, 0, 7); x.fill(); } x.fillStyle = '#E8A23A'; x.beginPath(); x.arc(px, py, 2, 0, 7); x.fill(); });
  return _flower = tex(c);
}
function islandShape(rx, rz, zc, k = 1, seed = 1) {
  const s = new THREE.Shape(), N = 56, r = mulberry(seed), ph = [r() * 7, r() * 7, r() * 7];
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, n = 1 + Math.sin(a * 3 + ph[0]) * .04 + Math.sin(a * 5 + ph[1]) * .03 + Math.sin(a * 9 + ph[2]) * .015;
    const px = Math.cos(a) * rx * k * n, pz = zc + Math.sin(a) * rz * k * n;
    i ? s.lineTo(px, pz) : s.moveTo(px, pz);
  }
  return s;
}
function extrudeShape(shape, depth, mats) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 }); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mats); m.receiveShadow = true; m.castShadow = false; return m; }
function uvTop(m, x0, x1, z0, z1) { const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(p.getY(i)) < .001) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), 1 - (p.getZ(i) - z0) / (z1 - z0)); }
function uvSide(m, per) { const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(p.getY(i)) > .001) uv.setXY(i, (Math.atan2(p.getZ(i), p.getX(i)) + Math.PI) * per, -p.getY(i)); }

function tree(kind, s = 1, seed = 1) {
  const g = new THREE.Group(), r = mulberry(seed);
  const greens = kind === 'sakura' ? ['#F4A7B9', '#F7C1CE', '#E98AA3'] : kind === 'old' ? ['#6E7A3E', '#7D8A48'] : ['#3F7A45', '#4E8F4A', '#2F6B3A', '#5A9A50'];
  g.add(mesh(new THREE.CylinderGeometry(.07, .12, .9, 7), L(kind === 'sakura' ? '#5A3A2E' : '#6B4430'), 0, .45));
  const canopy = new THREE.Group(); canopy.position.y = .95;
  const n = kind === 'old' ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const m = mesh(new THREE.IcosahedronGeometry(.32 + r() * .2, 1), new THREE.MeshLambertMaterial({ color: greens[i % greens.length], flatShading: true }), (r() - .5) * .55, r() * .35, (r() - .5) * .45);
    canopy.add(m);
  }
  g.add(canopy); g.scale.setScalar(s); g.userData.canopy = canopy; g.userData.ph = r() * 7;
  return g;
}
function hokora() {
  const g = new THREE.Group(), stone = L('#A9A292');
  g.add(mesh(new THREE.BoxGeometry(.7, .22, .52), stone, 0, .11), mesh(new THREE.BoxGeometry(.42, .36, .34), L('#8B5A3A'), 0, .4));
  const roof = mesh(new THREE.ConeGeometry(.38, .22, 4), L('#3A3A4A'), 0, .69); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(mesh(new THREE.CylinderGeometry(.06, .05, .08, 10), L('#C8392A'), .18, .26, .3));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(.18, .16), new THREE.MeshBasicMaterial({ color: '#FFD27A' })); glow.position.set(0, .42, .171); g.add(glow);
  return g;
}
function honden() {
  const g = new THREE.Group(), wood = L('#8B5A3A'), dark = L('#3A3A4A');
  g.add(mesh(new THREE.BoxGeometry(1.7, .26, 1.3), L('#A9A292'), 0, .13), mesh(new THREE.BoxGeometry(1.4, .8, 1), wood, 0, .66));
  [[-.62, .46], [.62, .46]].forEach(([x, z]) => g.add(mesh(new THREE.CylinderGeometry(.05, .05, .8, 8), L('#C8392A'), x, .66, z)));
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.5, .32), new THREE.MeshBasicMaterial({ color: '#FFD27A' })); win.position.set(0, .7, .502); g.add(win);
  const prof = new THREE.Shape(); prof.moveTo(-1.05, 0); prof.lineTo(0, .62); prof.lineTo(1.05, 0); prof.lineTo(.95, -.06); prof.lineTo(0, .5); prof.lineTo(-.95, -.06); prof.closePath();
  const rg = new THREE.ExtrudeGeometry(prof, { depth: 1.5, bevelEnabled: false }); rg.translate(0, 0, -.75);
  const roof = new THREE.Mesh(rg, dark); roof.position.y = 1.06; roof.castShadow = true; g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(.5, .06, .3), L('#A9A292'), 0, .03, .75));
  return g;
}
function house(seed) {
  const g = new THREE.Group(), r = mulberry(seed);
  g.add(mesh(new THREE.BoxGeometry(.9, .6, .7), L(['#C9A27A', '#B8946C'][seed % 2]), 0, .3));
  const roof = mesh(new THREE.ConeGeometry(.75, .45, 4), L('#4A3A3A'), 0, .82); roof.rotation.y = Math.PI / 4; roof.scale.z = .8; g.add(roof);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.2, .18), new THREE.MeshBasicMaterial({ color: '#FFD27A' })); win.position.set(r() < .5 ? -.2 : .2, .34, .352); g.add(win);
  return g;
}
function pagoda() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const w = 1 - i * .18, y = .1 + i * .5;
    g.add(mesh(new THREE.BoxGeometry(w * .7, .32, w * .7), L('#B8392A'), 0, y + .16));
    const roof = mesh(new THREE.ConeGeometry(w * .75, .2, 4), L('#2E2A3A'), 0, y + .42); roof.rotation.y = Math.PI / 4; g.add(roof);
  }
  g.add(mesh(new THREE.CylinderGeometry(.02, .02, .5, 6), L('#D9A93A'), 0, 2.4));
  return g;
}
function fence(len) {
  const g = new THREE.Group(), wood = L('#7A4E32'), n = Math.max(2, Math.round(len / .55));
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.BoxGeometry(.09, .42, .09), wood, -len / 2 + i * len / (n - 1), .21, 0));
  g.add(mesh(new THREE.BoxGeometry(len, .06, .06), wood, 0, .32, 0), mesh(new THREE.BoxGeometry(len, .06, .06), wood, 0, .16, 0));
  return g;
}
function bush(s, seed) {
  const g = new THREE.Group(), r = mulberry(seed);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.IcosahedronGeometry(.18 + r() * .1, 1), new THREE.MeshLambertMaterial({ color: ['#4E8F4A', '#3F7A45', '#5A9A50'][i], flatShading: true }), (r() - .5) * .35, .12, (r() - .5) * .2));
  g.scale.setScalar(s); return g;
}

// =====================================================================
// SANTUARIO DE PAPEL · isla de casillas 3D simples con recortes de papel 2D encima.
// Vista maqueta (perspectiva de lente angosta), giro libre y zoom. Cielo de papel según la hora,
// lluvia de vez en cuando. La grilla (world.js) manda: cada casilla tiene tipo, altura y rampa.
// =====================================================================
const LV = .42, SLAB = .24, TIER_H = 1.25, FOV = 24, ELEV = .58;
// Ancho en casillas del recorte de cada pieza de papel
const ART_W = { farol: .5, pino: .74, bambu: .52, arbusto: .72, flores: .56, roca: .56, torii: 1.0, cerezo: 1.08, minka: .95, pagoda: .74, templo: .93, castillo: .92, casate: .96, komainu: .6, campana: .62, incienso: .5, ema: .64, nobori: .32, sagrada: .6, chochin: .42, refugio: .95, suzuri: .6, brasero: .55, cerca: .9, arbol: .9 };
const NIGHT_FOG = new THREE.Color('#2A3262'), NIGHT_GROUND = new THREE.Color('#38446E');
const GLOW = { farol: { c: '#FFB45A', p: 1.6 }, chochin: { c: '#FF8A5A', p: 1.3 }, brasero: { c: '#FF7A3A', p: 1.4, always: true }, incienso: { c: '#FFC27A', p: .8 } };
const GROUND_C = { empty: '#D9D2C2', grass: '#8DBF5E', moss: '#5F9447', dirt: '#B98D5A', sand: '#E2CE97', slate: '#AAA59B', snow: '#F3F0EA', water: '#5AA5D2', road: '#555D68', ice: '#B8E3F4', wood: '#A9794D', stone: '#858B91', lava: '#D85A35', void: '#4A426C', deep: '#2E6591', sky: '#E6F5FF', tarmac: '#4A4658' };
const GROUND_DEF = { ...GROUND_C }; // colores por defecto: cada destino puede teñir alguno (setGroundColor) y al cambiar de destino se vuelve a estos
const STRATA = ['#A47D55', '#93704C', '#8A8075'];
// Cielo de papel: madrugada, amanecer, mañana, tarde, atardecer, noche
const PK = [
  { h: 0, in: '#4A5390', out: '#222850', sun: '#9FB3FF', si: 1.4, amb: 1.65, night: 1 },
  { h: 5, in: '#58588C', out: '#303660', sun: '#9FB3FF', si: 1.4, amb: 1.65, night: .9 },
  { h: 6.5, in: '#FFE2C2', out: '#E8A88A', sun: '#FFC690', si: 2.1, amb: 1.6, night: .25 },
  { h: 9, in: '#FFF6E4', out: '#E3D2B4', sun: '#FFF0D2', si: 2.8, amb: 2.0, night: 0 },
  { h: 16, in: '#FFF2DC', out: '#E6CDA8', sun: '#FFE6C0', si: 2.7, amb: 1.95, night: 0 },
  { h: 18.5, in: '#FFD9B0', out: '#D98E7A', sun: '#FFB27A', si: 2.2, amb: 1.7, night: .2 },
  { h: 20, in: '#5A4A7A', out: '#2A2550', sun: '#B0A0FF', si: 1.3, amb: 1.25, night: .75 },
  { h: 21.5, in: '#4A5390', out: '#222850', sun: '#9FB3FF', si: 1.4, amb: 1.65, night: 1 },
  { h: 24, in: '#4A5390', out: '#222850', sun: '#9FB3FF', si: 1.4, amb: 1.65, night: 1 },
];
function paperSky(h) {
  const i = PK.findIndex(k => k.h > h), a = PK[i - 1], b = PK[i], t = (h - a.h) / (b.h - a.h);
  const mix = k => new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t), n = k => a[k] + (b[k] - a[k]) * t;
  return { in: mix('in'), out: mix('out'), sun: mix('sun'), si: n('si'), amb: n('amb'), night: n('night') };
}
function hash(i, j, s = 0) { const v = Math.sin(i * 127.1 + j * 311.7 + s * 71.3) * 43758.5453; return v - Math.floor(v); }
// Proyección de caja: el grano queda a la misma escala en tapas, costados, rampas y esquinas
function boxUV(g) {
  if (g.index) g = g.toNonIndexed();
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u + .5; uv[i * 2 + 1] = v + .5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function roundSquare(w, d, rr) { // rr: radio por esquina [(-,-),(+,-),(+,+),(-,+)] en coordenadas de la forma
  const a = w / 2, b = d / 2, s = new THREE.Shape();
  s.moveTo(-a + rr[0], -b); s.lineTo(a - rr[1], -b); if (rr[1]) s.quadraticCurveTo(a, -b, a, -b + rr[1]);
  s.lineTo(a, b - rr[2]); if (rr[2]) s.quadraticCurveTo(a, b, a - rr[2], b);
  s.lineTo(-a + rr[3], b); if (rr[3]) s.quadraticCurveTo(-a, b, -a, b - rr[3]);
  s.lineTo(-a, -b + rr[0]); if (rr[0]) s.quadraticCurveTo(-a, -b, -a + rr[0], -b);
  return s;
}
function extrudeY(shape, h) { const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); return boxUV(g); }

// Recorte de papel parado (siempre mira a la cámara): Lambert para que tome la luz del día y la noche
const propMats = new Map();
function propMat(id) {
  if (propMats.has(id)) return propMats.get(id);
  const map = paper.artTex(id);
  const m = { front: new THREE.MeshLambertMaterial({ map, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: .32 }),
    depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5 }) };
  propMats.set(id, m); return m;
}
function paperProp(id, w, shadow = true) {
  const h = w * paper.artAspect(id), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2 - w * .07, 0);
  const M = propMat(id), m = new THREE.Mesh(geo, M.front);
  if (shadow) { m.castShadow = true; m.customDepthMaterial = M.depth; }
  m.rotation.order = 'YXZ';
  return m;
}
let _wmat, _fallMat, _foamMat;
const waterMat = () => _wmat ??= new THREE.MeshLambertMaterial({ color: GROUND_C.water, emissive: '#1F5E86', emissiveIntensity: .25 });
const fallMat = () => _fallMat ??= new THREE.MeshLambertMaterial({ color: GROUND_C.water, emissive: '#1F5E86', emissiveIntensity: .18, side: THREE.DoubleSide });
const foamMat = () => _foamMat ??= new THREE.MeshLambertMaterial({ map: paper.artTex('espuma'), alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveMap: paper.artTex('espuma'), emissiveIntensity: .6 });
const groundMats = new Map();
function gMat(col) {
  if (!groundMats.has(col)) groundMats.set(col, new THREE.MeshLambertMaterial({ color: col, map: paper.grainOn() ? paper.grainTex() : null }));
  return groundMats.get(col);
}
paper.onGrain(on => { groundMats.forEach(m => { m.map = on ? paper.grainTex() : null; m.needsUpdate = true; }); E?.host?.classList.toggle('grain', on); });
const edgeMat = new THREE.LineBasicMaterial({ color: '#3B2F26', transparent: true, opacity: .4 });
function edges(m, parent) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), edgeMat); e.position.copy(m.position); e.rotation.copy(m.rotation); parent.add(e); }

function sanctuary() {
  if (E.worlds.sanct) return E.worlds.sanct;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .5, 220);
  // CAMZ: distancia de la cámara de la partida (1 = la de siempre; menor = más zoom). ?zoom=0.9 para probar.
  const CAMZ = +(new URLSearchParams(location.search).get('zoom')) || .9;
  // Fondo: degradado de papel + sol, luna, estrellas y nubes en el plano de la pantalla
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const grad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { cin: { value: new THREE.Color() }, cout: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform vec3 cin; uniform vec3 cout; varying vec2 vUv; void main(){ float d = length((vUv - vec2(.5, .62)) * vec2(1.15, 1.)); gl_FragColor = vec4(mix(cin, cout, smoothstep(0., .78, d)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  grad.frustumCulled = false; bgScene.add(grad);
  const skyBit = (id, w, order) => { const h = w * paper.artAspect(id); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: paper.artTex(id), transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = order; bgScene.add(m); return m; };
  const stars = Array.from({ length: 24 }, () => { const s = skyBit('estrella', .045 + Math.random() * .05, 1); s.userData = { x: Math.random() * 2 - 1, y: .05 + Math.random() * .8, p: Math.random() * 6 }; return s; });
  const sunM = skyBit('sol', .44, 2), moonM = skyBit('luna', .36, 2);
  const skyClouds = Array.from({ length: 7 }, (_, i) => { const c = skyBit('nube', .24 + Math.random() * .18, 3); c.userData = { x: Math.random() * 2.4 - 1.2, y: .1 + Math.random() * .5, v: .012 + Math.random() * .02, extra: i >= 3 }; return c; });

  const hemi = new THREE.HemisphereLight('#FFF3E0', '#7D6A58', 2), sun = new THREE.DirectionalLight('#FFF0D2', 2.6);
  scene.add(hemi, sun, sun.target);
  const world = new THREE.Group(), island = new THREE.Group(), ov = new THREE.Group(), fx = new THREE.Group();
  scene.add(world); world.add(island, ov, fx);
  const blobs = makeBlobBatch(); scene.add(blobs.mesh);
  const lights = Array.from({ length: 6 }, () => { const p = new THREE.PointLight('#FFB45A', 0, 3.6, 2); scene.add(p); return p; });
  // Misma función para el santuario y la pista: cada luz va sobre un solo objeto brillante
  const applyLights = (list, night, t) => lights.forEach((p, i) => { const L0 = list[i]; if (!L0) { p.intensity = 0; return; } p.color.set(L0.c); p.position.set(L0.x, L0.y, L0.z); p.intensity = L0.p * (L0.always ? .6 + night * 1.6 : night * 2.2) * (1 + Math.sin(t * 8 + i) * .06); });
  // Mar de nubes debajo de la isla
  const seaClouds = Array.from({ length: 8 }, (_, i) => { const m = paperProp('nube', 1.1 + Math.random() * .8, false); m.userData = { a: i / 8 * Math.PI * 2, v: .05 + Math.random() * .08, y: Math.random() }; scene.add(m); return m; });
  // Luciérnagas de noche
  const FF = 28, fg = new THREE.BufferGeometry(), fseeds = Array.from({ length: FF }, () => Math.random() * 20);
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FF * 3), 3));
  const fmat = new THREE.PointsMaterial({ map: dotTex(), size: .2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#FFE27A', opacity: 0 });
  scene.add(new THREE.Points(fg, fmat));
  // Pétalos del cerezo
  const petals = Array.from({ length: 24 }, (_, i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(.06, .045), new THREE.MeshLambertMaterial({ color: i % 2 ? '#F7C4D4' : '#EFA0BC', side: THREE.DoubleSide, emissive: '#FFFFFF', emissiveIntensity: .3 })); p.visible = false; p.userData.life = 0; fx.add(p); return p; });
  // Lluvia
  const RN = 520, rpos = new Float32Array(RN * 6), rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#6E93AE', transparent: true, opacity: .55 })); rain.visible = false; scene.add(rain);
  const drop = (i, any) => { const s = (W.N || 5) / 2 + 1.5, x = (Math.random() * 2 - 1) * s, z = (Math.random() * 2 - 1) * s, y = any ? Math.random() * 7 : 7; rpos.set([x, y, z, x + .04, y - .28, z], i * 6); };
  // Ondas de papel en el agua
  const ringTex = (() => { const c = canvas(64), x = c.getContext('2d'); x.strokeStyle = 'rgba(255,253,246,.95)'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.stroke(); return tex(c); })();
  const rings = Array.from({ length: 8 }, () => { const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.visible = false; r.userData.life = 0; fx.add(r); return r; });

  const W = { name: 'sanct', scene, camera, world, ov, island, fx, items: new Map(), opts: {}, cols: 0, rows: 0, N: 5, sig: '', tops: new Map(), tufts: [], foams: [], az: Math.PI / 4, azT: Math.PI / 4, zoom: 1, rainK: 0, nightK: 0,
    bg: { scene: bgScene, cam: bgCam }, onResize(w, h) { const a = w / h; bgCam.left = -a; bgCam.right = a; bgCam.updateProjectionMatrix(); } }; if (/[?&]debug/.test(location.search)) window.__W = W;
  for (let i = 0; i < RN; i++) drop(i, true);
  let az0 = 0;
  W.dragStart = () => { az0 = W.az; W.dragging = true; };
  W.drag = dx => { if (W.opts.runner || W.paintMode || W.focus || W.grabbing) return; W.az = W.azT = az0 - dx * .009; };
  W.dragEnd = () => { W.dragging = false; };
  W.pinchStart = () => { W.z0 = W.zoom; };
  W.pinch = k => { if (W.opts.runner) return; W.zoom = Math.min(2.6, Math.max(.6, (W.z0 || 1) * k)); };
  W.zoomBy = k => { if (W.opts.runner) return; W.zoom = Math.min(2.6, Math.max(.6, W.zoom * k)); };
  const tileHit = ray => { const h = ray.intersectObjects([...W.tops.values()], false)[0]; return h ? h.object.userData : null; };
  W.paint = ray => { const t = tileHit(ray); if (t) W.opts.onTile?.(t.x, t.y); };
  W.tap = ray => {
    const { mode, onTap, onCell, tool, onTile } = W.opts;
    if (mode === 'placing') { const t = tileHit(ray); if (t) onCell?.(t.x, t.y); return; }
    if (tool && tool !== 'move') { if (W.paintMode) return; const t = tileHit(ray); if (t) onTile?.(t.x, t.y); return; }
    const id = hitItem(W, ray); if (id) { poke(id); onTap?.(id); return; }
    if (mode === 'build') { const t = tileHit(ray); if (t) onCell?.(t.x, t.y); else W.opts.onMiss?.(); }
  };
  // Construir: se agarra un objeto o Paper Voyager y se arrastra; la huella se pinta verde (entra) o roja (no entra)
  const ghost = new THREE.Group(); world.add(ghost);
  const gq = (col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.94, .94), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false, depthTest: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; return m; };
  W.grab = ray => {
    const { mode, tool } = W.opts; if (mode !== 'build' || (tool && tool !== 'move')) return false;
    const id = hitItem(W, ray), o = id && W.items.get(id); if (!o) return false;
    const t = tileHit(ray), d = o.d;
    W.grabbing = { id, o, ox: t ? Math.min(d.w - 1, Math.max(0, t.x - d.x)) : 0, oy: t ? Math.min(d.h - 1, Math.max(0, t.y - d.y)) : 0, x: d.x, y: d.y, ok: true, moved: false };
    return true;
  };
  W.grabMove = ray => {
    const g = W.grabbing, t = g && tileHit(ray); if (!t) return;
    const d = g.o.d, x = Math.min(W.cols - d.w, Math.max(0, t.x - g.ox)), y = Math.min(W.rows - d.h, Math.max(0, t.y - g.oy));
    if (x === g.x && y === g.y && g.moved) return;
    g.x = x; g.y = y; g.moved = x !== d.x || y !== d.y; g.ok = !g.moved || !!W.opts.canPlace?.(g.id, x, y);
    const [cx, cy, cz] = toWorld(W, { ...d, x, y }); g.o.group.position.set(cx, cy + .18, cz);
    ghost.clear(); const ox = (W.cols - 1) / 2, oz = (W.rows - 1) / 2;
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) { const q = gq(g.ok ? '#5DB84F' : '#E8452C'); q.position.set(x + i - ox, W.tY(x + i, y + j) + .05, y + j - oz); ghost.add(q); }
  };
  W.grabEnd = () => {
    const g = W.grabbing; W.grabbing = null; ghost.clear(); if (!g) return;
    const [cx, cy, cz] = toWorld(W, g.o.d); g.o.group.position.set(cx, cy, cz);
    if (g.moved) W.opts.onMove?.(g.id, g.ok ? g.x : null, g.ok ? g.y : null);
  };
  W.longPress = ray => { const id = hitItem(W, ray); if (id && W.opts.mode === 'play') W.opts.onLong?.(id); };

  const tmp = new THREE.Vector3();
  W.update = (t, dt) => {
    const h = hourNow(), sk = paperSky(h), R0 = W.opts.rain;
    if (!(t < W.rainCheck)) { W.rainCheck = t + 2; W.rainNow = !!(typeof R0 === 'function' ? R0() : R0); } const rainNow = W.rainNow;
    W.rainK += ((rainNow ? 1 : 0) - W.rainK) * Math.min(1, dt * 1.2); const rk = W.rainK, night = sk.night; W.nightK = night;
    // cielo
    const dayRainIn = new THREE.Color('#CDD3D6'), dayRainOut = new THREE.Color('#AEB8BF'), nRainIn = new THREE.Color('#2A2F3F'), nRainOut = new THREE.Color('#1B1E2B');
    grad.material.uniforms.cin.value.copy(sk.in).lerp(dayRainIn.lerp(nRainIn, night), rk * .85);
    grad.material.uniforms.cout.value.copy(sk.out).lerp(dayRainOut.lerp(nRainOut, night), rk * .85);
    const asp = bgCam.right, cl = v => Math.min(1, Math.max(0, v));
    // El sol sólo existe de 5:30 a 19:30 y se hunde al ponerse; la luna sale de 18:30 a 6:30
    const dp = cl((h - 5.5) / 14), mt = (h - 18.5 + 24) % 24, np = cl(mt / 12), sunVis = cl((h - 5.5) / .8) * cl((19.5 - h) / .8), moonVis = cl(mt / .8) * cl((12 - mt) / .8);
    sunM.position.set(-asp * .7 + dp * asp * 1.4, .1 + Math.sin(dp * Math.PI) * .66, 0); sunM.rotation.z = t * .04; sunM.material.opacity = sunVis * (1 - rk * .92); sunM.visible = sunVis > .01;
    moonM.position.set(-asp * .7 + np * asp * 1.4, .15 + Math.sin(np * Math.PI) * .6, 0); moonM.material.opacity = moonVis * (1 - rk * .85); moonM.visible = moonVis > .01;
    stars.forEach(s => { const u = s.userData; s.position.set(u.x * asp, u.y, 0); s.material.opacity = night * (1 - rk) * (.55 + .45 * Math.sin(t * 2 + u.p)); });
    const cc = new THREE.Color('#FFFFFF').lerp(new THREE.Color('#9AA3AB'), rk).lerp(new THREE.Color('#5D6592'), night * .8);
    skyClouds.forEach(c => { const u = c.userData; u.x += u.v * dt * (1 + rk); if (u.x * asp > asp + .5) u.x = -(asp + .5) / asp; c.position.set(u.x * asp, u.y, 0); c.material.color.copy(cc); c.material.opacity = u.extra ? rk : 1; });
    // luz
    hemi.intensity = sk.amb * (1 - rk * .15); hemi.color.set('#FFF3E0').lerp(new THREE.Color('#7D8CC8'), night); hemi.groundColor.set('#7D6A58').lerp(new THREE.Color('#4A4C78'), night);
    sun.color.copy(sk.sun); sun.intensity = sk.si * (1 - rk * .5);
    const c0 = W.center || 0; sun.position.set(c0 - 6, 12, c0 + 5); sun.target.position.set(c0, 0, c0);
    waterMat().emissiveIntensity = .22 + Math.sin(t * 1.4) * .06;
    // Cámara runner: fija detrás del Paper Voyager, mirando siempre hacia el horizonte.
    const runner = W.opts.runner;
    if (runner) {
      const ro = W.items.get(runner.playerId);
      if (ro) {
        if (runner.hitPause > 0) runner.hitPause = Math.max(0, runner.hitPause - dt);
        else if (!runner.gameOver && runner.started) runner.distance = (runner.distance || 0) + dt * (runner.speed || 1.25);
        const pos = runner.startRow - runner.distance;
        // Cada fila del camino guarda por dónde entra el corredor (e) y por dónde sale (x).
        // Entre el centro de la fila y SLIDE, se desliza de e a x (tiles laterales);
        // el resto del tramo va de x a la entrada de la fila siguiente (recto o diagonal).
        const SLIDE = .35;
        const row = Math.ceil(pos), nextRow = row - 1, blend = Math.max(0, Math.min(1, row - pos));
        const here = runner.path?.[row], next = runner.path?.[nextRow];
        if (runner.distance > .04 && !here && !runner.gameOver) {
          runner.gameOver = true; runner.onGameOver?.('Se terminó el camino. ¡Construí un poco más adelante!');
        }
        if (blend > SLIDE && !next && !runner.gameOver) {
          runner.gameOver = true; runner.onGameOver?.('El camino se terminó antes de poder avanzar');
        }
        const entryA = here?.e ?? here?.x ?? runner.lane ?? 2, exitA = here?.x ?? entryA, entryB = next?.e ?? next?.x ?? exitA;
        const wantedLane = blend <= SLIDE
          ? entryA + (exitA - entryA) * (blend / SLIDE)
          : exitA + (entryB - exitA) * ((blend - SLIDE) / (1 - SLIDE));
        runner.visualLane = (runner.visualLane ?? entryA) + (wantedLane - (runner.visualLane ?? entryA)) * Math.min(1, dt * 14);
        runner.lane = Math.round(wantedLane);
        (runner.coins || []).forEach(coin => {
          if (coin.collected || coin.missed) return;
          // La moneda se junta si el corredor pasa por su carril en cualquier momento de esa fila
          // (también durante un desplazamiento lateral).
          if (pos <= coin.y + .5 && pos >= coin.y - .5 && Math.abs(Math.round(runner.visualLane ?? runner.lane ?? 2) - coin.x) === 0) {
            coin.collected = true;
            const item = W.items.get(coin.id); if (item) item.group.visible = false;
            runner.onCoin?.(coin.id);
          } else if (pos < coin.y - .5) { coin.missed = true; runner.onCoinMiss?.(coin.id); }
        });
        const ox = (W.cols - 1) / 2, oz = (W.rows - 1) / 2;
        const playerZ = runner.startRow - oz - runner.distance;
        ro.group.position.x = (runner.visualLane ?? runner.lane ?? 2) - ox;
        ro.group.position.z = playerZ;
        // Altura exacta del suelo bajo el corredor: en una rampa depende de cuánto avanzó dentro del tile,
        // así nunca queda hundido ni flotando al subir o bajar.
        const gRow = Math.max(0, Math.min(W.rows - 1, blend < .5 ? row : nextRow)), gFrac = blend < .5 ? blend : blend - 1;
        const gLane = Math.round(runner.visualLane ?? runner.lane ?? 2), gTile = W.opts.tiles[gLane + ',' + gRow];
        const groundY = gTile?.r ? gTile.h * LV + (.5 + (gTile.r[1] < 0 ? gFrac : -gFrac)) * LV : (W.tY(gLane, gRow) || 0);
        ro.group.position.y += (groundY - ro.group.position.y) * Math.min(1, dt * 26);
        runner.camY = (runner.camY || 0) + (ro.group.position.y - (runner.camY || 0)) * Math.min(1, dt * 4);
        // En el mar el personaje desaparece y navega el barco de papel (runner.boatId) en su lugar.
        ro.group.visible = !runner.onBoat && !runner.hidden; // hidden: en el inicio lo muestra el personaje grande del menú
        runner.lean = ((runner.lean || 0) * .8) + ((runner.visualLane - (runner.prevVisual ?? runner.visualLane)) / Math.max(dt, .001) / 4) * .2; runner.prevVisual = runner.visualLane;
        const boat = runner.boatId ? W.items.get(runner.boatId) : null;
        if (boat && runner.onBoat) {
          const g = boat.group, bx = (runner.visualLane ?? 2) - ox;
          g.position.x += (bx - g.position.x) * Math.min(1, dt * 14);
          g.position.z += (playerZ - g.position.z) * Math.min(1, dt * 18);
          g.position.y += ((runner.vehicleY ?? -.12) - g.position.y) * Math.min(1, dt * 6);
        }
        runnerWindow(W, Math.ceil(pos));
        // Escenario del mundo: suelo alrededor de la pista, horizonte de papel en capas, sol, bruma y recortes a los costados
        if (runner.fx) {
          if (!W.look) {
            const T = runner.look || {
              sand:   { fog: '#F3DDB0', ground: '#E3C98C', far: ['#F0D7A6', '#EDD09A', '#E4C285', '#DDB877'], sun: '#FFF3CF', ridge: 'dune' },
              petals: { fog: '#E6F4DA', ground: '#A6CC78', far: ['#D6EBBB', '#C4E0A2', '#AED488', '#97C670'], sun: '#FFF8DC', ridge: 'dune' },
              snow:   { fog: '#F0F6FB', ground: '#E1EBF2', far: ['#F6FAFD', '#E4EEF6', '#D0E1EE', '#BFD5E5'], sun: '#FFFDF2', ridge: 'peak' },
              leaves: { fog: '#DCEBC6', ground: '#7DA45A', far: ['#BBD69E', '#9FC47F', '#80AF62', '#69994E'], sun: '#FFE7A8', ridge: 'dune' },
              costa:  { fog: '#DDF3F5', ground: '#F2E3B5', far: ['#C4E8EC', '#A9DCE2', '#8FCED6', '#F0D9A0'], sun: '#FFF6D0', ridge: 'dune' },
              volcan: { fog: '#F0CDB0', ground: '#6E5A58', far: ['#D29A7C', '#B06A52', '#8E4C3E', '#6E3A32'], sun: '#FFB05A', ridge: 'peak' },
              bambu:  { fog: '#E3F0C8', ground: '#9FBF6A', far: ['#D2E4AA', '#BAD68E', '#A0C672', '#88B55C'], sun: '#FFF4C4', ridge: 'dune' },
              pueblo: { fog: '#F6DFC8', ground: '#D9C4A0', far: ['#EFD2C2', '#E2B9A6', '#D0A08E', '#BE8A78'], sun: '#FFD08A', ridge: 'dune' },
            }[runner.fx] || null; if (!T) { runner.fx = null; }
            const L = W.look = new THREE.Group(); W.scene.add(L);
            W.scene.fog = new THREE.Fog(T.fog, 15, 52);
            L.userData.fogDay = new THREE.Color(T.fog); L.userData.groundDay = new THREE.Color(T.ground);
            const flat = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
            const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: T.ground, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.36; ground.receiveShadow = true; L.add(ground); L.userData.ground = ground;
            const ridge = (w, h, c, x, z, kind = T.ridge) => { const W0 = 512, H0 = Math.max(64, Math.round(W0 * h / w)), PD = 16, pw = w * (W0 + 2 * PD) / W0, ph = h * (H0 + 2 * PD) / H0, g = new THREE.PlaneGeometry(pw, ph); g.translate(0, ph / 2 - PD * h / H0, 0);
              const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ridgeTexture(kind, w, h, c, Math.round(x * 3 + z), runner.fx === 'snow'), transparent: true, alphaTest: .02, depthWrite: false, fog: false })); m.position.set(x, -.4, z); m.renderOrder = -10 + Math.round(-z); L.add(m); return m; };
            const k = T.ridge === 'peak' ? 1.5 : 1;
            L.userData.far = [ridge(26, 5.2 * k, T.far[0], -9, -36), ridge(30, 6.4 * k, T.far[1], 10, -37), ridge(18, 3.6 * k, T.far[2], 0, -34), ridge(16, 3 * k, T.far[3], -13, -32), ridge(16, 3.2 * k, T.far[3], 14, -34.6)];
            // (sin disco de sol acá: el cielo de papel ya trae su sol y sus estrellas)
            // Monumento del destino (Cristo, pagoda, faro…): un recorte grande de papel entre las colinas; si el destino no trae uno, no se dibuja
            if (runner.landmark) { const s = 8.5 * (runner.lmScale || 1), g = new THREE.PlaneGeometry(s, s); g.translate(0, s / 2, 0); const lm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: paperTexture(runner.landmark), transparent: true, alphaTest: .5, fog: false, color: 0xF2EEE8 })); lm.position.set(5.2 - (s - 8.5) * .5 + (runner.lmX || 0), -1.2, -33) /* si es más grande, crece hacia el centro y no se sale de la pantalla */; lm.userData.qa = 'monumento'; L.add(lm); L.userData.far.push(lm);
              // Capas delanteras del destino (runner.fore, ver FORE en destinos.js): bahía, colinas y bruma que tapan la base del monumento
              if (runner.fore) { const x0 = lm.position.x - s / 2, z0 = lm.position.z, col = c => Array.isArray(c) ? '#' + new THREE.Color(col(c[0])).lerp(new THREE.Color(col(c[1])), c[2]).getHexString() : typeof c === 'number' ? T.far[c] : c === 'fog' ? T.fog : c;
                runner.fore.forEach(f => { let m;
                  if (f.t === 'hill') { m = ridge(f.w, f.h, col(f.c), x0 + f.x * s, z0 + (f.dz || .4), f.kind || T.ridge); m.renderOrder = 40; } // después de todo el horizonte (las cordilleras no escriben profundidad y la taparían)
                  else if (f.t === 'band') { m = new THREE.Mesh(new THREE.PlaneGeometry(f.w ? f.w * s : 60, f.z1 - f.z0), new THREE.MeshBasicMaterial({ color: col(f.c), fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(f.w ? x0 + (f.x ?? .5) * s : 0, -.3, z0 + (f.z0 + f.z1) / 2); m.renderOrder = -30; L.add(m); }
                  else if (f.t === 'cut') { const g2 = new THREE.PlaneGeometry(f.s, f.s); g2.translate(0, f.s / 2, 0); m = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: paperTexture(f.svg), transparent: true, opacity: f.o ?? 1, alphaTest: f.at ?? .02 /* at: umbral de alfa; .5 para recortes nítidos (con .02 las mipmaps lejanas dejan un halo crema en todo el cuadrado) */, depthWrite: false, fog: false, color: 0xF2EEE8 })); m.position.set(x0 + f.x * s, (f.y || 0) - .4, z0 + (f.dz || .2)); m.renderOrder = f.ro ?? 35; L.add(m); }
                  if (m) { m.userData.qa = 'fore'; L.userData.far.push(m); } }); } } // qa: lo usan scripts/qa-ciudades.py y la galería
            const C = '#FFF4DC', wrap = inner => `<svg viewBox="0 0 120 120"><g stroke="${C}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${inner}</g>${inner}</svg>`;
            const ARTS = runner.look?.props || {
              sand: [wrap('<path d="M52 110 L52 40 Q60 26 68 40 L68 110Z" fill="#6FA255"/><path d="M52 78 L34 78 Q26 78 26 68 L26 54 Q32 46 38 54 L38 66 L52 66Z" fill="#6FA255"/><path d="M68 70 L84 70 Q92 70 92 60 L92 44 Q86 36 80 44 L80 58 L68 58Z" fill="#6FA255"/>'),
                wrap('<path d="M14 110 L24 74 L46 56 L74 62 L100 84 L106 110Z" fill="#C9A566"/><path d="M26 76 L46 58 L54 82 L38 96Z" fill="#E2C68E"/>'),
                wrap('<path d="M10 110 Q40 62 64 84 Q84 60 110 110Z" fill="#DDBF7E"/>')],
              petals: [wrap('<rect x="54" y="66" width="12" height="44" rx="4" fill="#8A5F38"/><circle cx="60" cy="48" r="32" fill="#F7B7C8"/><circle cx="46" cy="40" r="10" fill="#FFD3DE"/><circle cx="72" cy="56" r="8" fill="#E58BA5"/>'),
                wrap('<path d="M16 110 Q22 70 44 78 Q54 54 74 74 Q96 66 104 110Z" fill="#6FB24F"/><circle cx="40" cy="88" r="6" fill="#FFF4DC"/><circle cx="66" cy="80" r="6" fill="#F2B937"/><circle cx="84" cy="94" r="5" fill="#F29BB8"/>'),
                wrap('<rect x="55" y="70" width="10" height="40" rx="4" fill="#8A5F38"/><circle cx="60" cy="52" r="30" fill="#5DB84F"/><circle cx="48" cy="44" r="9" fill="#86D66F"/>')],
              snow: [wrap('<rect x="55" y="88" width="10" height="22" rx="3" fill="#8A5F38"/><path d="M60 14 L84 50 L72 50 L92 80 L28 80 L48 50 L36 50Z" fill="#3F7F6A"/><path d="M60 14 L72 32 Q60 38 48 32Z M40 62 Q60 70 80 62 L92 80 L28 80Z" fill="#FFFFFF"/>'),
                wrap('<path d="M12 110 Q30 70 56 80 Q80 62 108 110Z" fill="#FFFFFF"/><path d="M12 110 Q40 96 108 110Z" fill="#D7E6F0"/>'),
                wrap('<path d="M18 110 L28 78 L48 62 L74 68 L98 88 L104 110Z" fill="#9FB2C2"/><path d="M28 78 L48 62 L74 68 L64 76 L40 84Z" fill="#FFFFFF"/>')],
              leaves: [wrap('<rect x="54" y="74" width="12" height="36" rx="4" fill="#6B4A2E"/><path d="M60 8 L86 46 L74 46 L94 78 L26 78 L46 46 L34 46Z" fill="#3E7D45"/><path d="M60 8 L72 26 L48 26Z" fill="#5DA35A"/>'),
                wrap('<rect x="52" y="78" width="16" height="32" rx="6" fill="#F5E7C8"/><path d="M22 80 Q24 40 60 40 Q96 40 98 80Z" fill="#E8452C"/><circle cx="44" cy="62" r="6" fill="#FFF4DC"/><circle cx="70" cy="56" r="7" fill="#FFF4DC"/><circle cx="82" cy="70" r="4" fill="#FFF4DC"/>'),
                wrap('<rect x="55" y="66" width="10" height="44" rx="4" fill="#6B4A2E"/><circle cx="60" cy="46" r="32" fill="#D9862E"/><circle cx="46" cy="38" r="10" fill="#F2B937"/><circle cx="74" cy="56" r="8" fill="#B86A1E"/>')],
              costa: [wrap('<path d="M56 110 Q52 70 62 40 L70 42 Q62 72 66 110Z" fill="#B98D5A"/><path d="M64 40 Q40 22 18 36 Q40 34 60 46Z M64 40 Q88 20 108 38 Q86 34 68 46Z M64 40 Q56 14 34 10 Q54 22 60 42Z M64 40 Q76 14 96 12 Q78 24 70 42Z" fill="#4FA85A"/><circle cx="62" cy="46" r="5" fill="#8A5F38"/>'),
                wrap('<rect x="57" y="40" width="6" height="70" rx="3" fill="#8A5F38"/><path d="M12 52 Q60 -4 108 52 Q84 44 60 52 Q36 44 12 52Z" fill="#E8452C"/><path d="M36 40 Q60 8 84 40 Q72 38 60 46 Q48 38 36 40Z" fill="#FFF4DC"/>'),
                wrap('<path d="M60 40 L70 66 L98 68 L76 86 L84 112 L60 96 L36 112 L44 86 L22 68 L50 66Z" fill="#F29B6A"/><circle cx="60" cy="78" r="5" fill="#FFD3B0"/>')],
              volcan: [wrap('<path d="M14 110 L26 72 L48 52 L76 60 L100 84 L106 110Z" fill="#4A3F45"/><path d="M40 110 L50 84 L44 70 L58 78 L66 62 L70 86 L84 92 L74 110Z" fill="#FF8A2B"/><path d="M52 110 L56 92 L62 100 L66 88 L68 110Z" fill="#FFD46B"/>'),
                wrap('<path d="M56 110 L58 64 L44 40 L52 38 L60 54 L66 28 L74 30 L68 58 L84 46 L88 52 L68 72 L66 110Z" fill="#3D3438"/>'),
                wrap('<path d="M22 110 Q30 78 60 78 Q90 78 98 110Z" fill="#5B4A4A"/><ellipse cx="60" cy="80" rx="18" ry="6" fill="#FF8A2B"/><circle cx="52" cy="54" r="12" fill="#D9D3EC"/><circle cx="68" cy="36" r="9" fill="#D9D3EC"/>')],
              bambu: [wrap('<rect x="34" y="18" width="10" height="92" rx="4" fill="#7DB04A"/><rect x="56" y="6" width="11" height="104" rx="4" fill="#8FC25A"/><rect x="79" y="26" width="9" height="84" rx="4" fill="#6FA044"/><path d="M44 40 Q60 30 66 42 Q54 42 44 46Z M67 30 Q84 18 92 30 Q78 30 67 36Z M34 60 Q18 52 12 62 Q24 62 34 66Z" fill="#5E9A3C"/><path d="M34 48 h10 M34 78 h10 M56 40 h11 M56 74 h11 M79 56 h9 M79 86 h9" stroke="#4E7F32" stroke-width="3"/>'),
                wrap('<rect x="50" y="84" width="20" height="26" rx="3" fill="#9AA1A6"/><rect x="42" y="56" width="36" height="30" rx="4" fill="#B8BEC0"/><path d="M30 58 Q60 30 90 58Z" fill="#7C8388"/><rect x="52" y="64" width="16" height="14" rx="2" fill="#FFD46B"/><circle cx="60" cy="34" r="6" fill="#7C8388"/>'),
                wrap('<path d="M60 110 Q30 96 16 66 Q40 76 56 100 Q48 64 60 36 Q72 64 64 100 Q80 76 104 66 Q90 96 60 110Z" fill="#5E9A3C"/>')],
              pueblo: [wrap('<rect x="56" y="20" width="7" height="90" rx="3" fill="#6B4A2E"/><path d="M60 24 L88 24 L88 30 L60 30Z" fill="#6B4A2E"/><rect x="72" y="34" width="24" height="34" rx="11" fill="#E8452C"/><rect x="76" y="30" width="16" height="6" rx="2" fill="#2B1D16"/><rect x="76" y="66" width="16" height="6" rx="2" fill="#2B1D16"/><rect x="80" y="44" width="8" height="14" rx="3" fill="#FFD46B"/>'),
                wrap('<rect x="26" y="62" width="68" height="48" rx="4" fill="#FFF0D2"/><path d="M12 64 Q60 22 108 64 L100 70 Q60 40 20 70Z" fill="#3E4A6E"/><rect x="52" y="80" width="16" height="30" rx="2" fill="#8A5F38"/><rect x="32" y="76" width="12" height="12" rx="2" fill="#8EC7D8"/><rect x="76" y="76" width="12" height="12" rx="2" fill="#8EC7D8"/>'),
                wrap('<rect x="24" y="54" width="72" height="56" rx="3" fill="#EBB84A"/><path d="M14 58 L26 34 L94 34 L106 58Z" fill="#B5532F"/><rect x="50" y="78" width="20" height="32" rx="2" fill="#6B4A2E"/><rect x="31" y="68" width="13" height="18" rx="2" fill="#3F7F6A"/><rect x="76" y="68" width="13" height="18" rx="2" fill="#3F7F6A"/><path d="M20 46 L100 46" stroke="#8E3F24" stroke-width="3"/><ellipse cx="38" cy="62" rx="5" ry="6.5" fill="#E8452C"/><ellipse cx="60" cy="64" rx="5" ry="6.5" fill="#F2B937"/><ellipse cx="82" cy="62" rx="5" ry="6.5" fill="#E8452C"/>')],
            }[runner.fx];
            L.userData.props = Array.from({ length: 18 }, (_, i) => { const s = i % 3 === 0 ? 1.7 : i % 3 === 1 ? 1.15 : 1.9, g = new THREE.PlaneGeometry(s, s); g.translate(0, s / 2, 0); const lamp = !!runner.look?.lamps?.[i % ARTS.length], tex = paperTexture(ARTS[i % ARTS.length]), em = lamp ? dotMask(tex) : tex, m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: .04, side: THREE.DoubleSide, emissive: lamp ? '#FFD27A' : '#FFFFFF', emissiveMap: em, emissiveIntensity: lamp ? 1.4 : .32 })); m.castShadow = true; m.userData = { base: i * 2.2, x: (i % 2 ? 1 : -1) * (3.5 + ((i * 7) % 5) * .9), lamp, s }; if (lamp && i % 2) m.scale.x = -1; /* los faroles de la derecha miran hacia la pista */ L.add(m);
              const li = lamp && runner.look?.lights?.[i % ARTS.length];
              if (li) { const lx = (li.x - 60) / 120 * s, ly = (120 - li.y) / 120 * s, gs = s * 1.1 * li.r, gl = new THREE.Sprite(glowMat()); gl.scale.set(gs, gs, 1); gl.position.set(lx, ly, .03); gl.renderOrder = 3; gl.visible = false; m.add(gl);
                const pl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat()); pl.rotation.x = -Math.PI / 2; pl.scale.set(s * 1.5 * li.r, s * 1.5 * li.r, 1); pl.visible = false; pl.renderOrder = 1; L.add(pl); m.userData.glow = gl; m.userData.pool = pl; m.userData.lx = lx; }
              return m; });
          }
          const U = W.look.userData; U.ground.position.z = playerZ - 20;
          U.far.forEach(m => { if (m.userData.dz == null) m.userData.dz = m.position.z; m.position.z = playerZ + m.userData.dz; });
          const nk = W.nightK || 0, lamps = [];
          // De noche la niebla y el suelo de la pista se oscurecen (antes quedaban con el verde de día y lavaban los faroles)
          if (W.look?.userData?.fogDay && W.scene.fog) { W.scene.fog.color.copy(W.look.userData.fogDay).lerp(NIGHT_FOG, nk * .9); W.look.userData.ground.material.color.copy(W.look.userData.groundDay).lerp(NIGHT_GROUND, nk * .8); }
          U.props.forEach(m => { const rel = (((m.userData.base - playerZ) % 39.6) + 39.6) % 39.6; m.position.set(m.userData.x, -.36, playerZ - 33 + rel); m.quaternion.copy(W.camera.quaternion); if (m.userData.lamp && nk > .15) lamps.push(m);
            const gl = m.userData.glow; if (gl) { const on = nk > .02; gl.visible = on; m.userData.pool.visible = on; if (on) { m.userData.pool.position.set(m.position.x + m.userData.lx * .5 * Math.sign(m.scale.x), -.33, m.position.z + .15); } } });
          if (U.props.some(m => m.userData.glow)) { glowMat().opacity = Math.min(1, nk * 1.1) * .95; poolMat().opacity = Math.min(1, nk * 1.1) * .45; }
          // De noche los farolillos alumbran como en el santuario: luces puntuales cálidas (las 6 de la reserva) en los más cercanos al corredor
          lamps.sort((a, b) => Math.abs(a.position.z - playerZ) - Math.abs(b.position.z - playerZ));
          applyLights([], nk, t); // faroles de la pista: sólo adorno, no dan luz
        }
        // Al desembarcar, el barco se aparta hacia un costado a nivel del agua para no tapar la vista.
        const left = runner.leaveBoat ? W.items.get(runner.leaveBoat) : null;
        if (left) { const g = left.group, mode = runner.leaveMode, dir = g.position.x >= 0 ? 1 : -1; g.position.x += dt * (mode === 'up' ? 1.4 : mode === 'side' ? 5 : 3.2) * dir; g.position.y += dt * (mode === 'up' ? 2 : 0); /* barco (sin leave): se desliza al costado a nivel del agua, sin hundirse */ if (g.position.y < -1.4 || g.position.y > 7 || Math.abs(g.position.x) > 6) { g.visible = false; runner.leaveBoat = null; } }
        if (runner.gameOver) runner.hitPause = 999;
        runner.playerZ = playerZ;
        // Preview: todas las casillas donde se puede construir ahora (adelante, diagonal o lateral).
        // La principal (la que se construiría con el dedo actual) late más fuerte.
        if (!W.runnerHints) {
          W.runnerHints = Array.from({ length: 3 }, () => {
            const mat = new THREE.MeshBasicMaterial({ color: '#F2B937', transparent: true, opacity: .48, depthWrite: false, side: THREE.DoubleSide });
            const m = new THREE.Mesh(new THREE.PlaneGeometry(.88, .88), mat);
            m.rotation.x = -Math.PI / 2; m.renderOrder = 8; W.fx.add(m); return m;
          });
        }
        const hints = runner.gameOver ? [] : (runner.hints || []);
        W.runnerHints.forEach((m, i) => {
          const h = hints[i], top = h && W.tops.get(h.x + ',' + h.y);
          m.visible = !!top;
          if (!m.visible) return;
          m.position.set(h.x - ox, W.tY(h.x, h.y) + (h.lift || 0) + .075, h.y - oz);
          m.material.color.set(h.bad ? '#E8452C' : runner.hintColor || '#F2B937'); // rojo = aviso de choque (la corriente te lleva a una roca)
          m.material.depthTest = !h.bad; // el aviso rojo se ve por encima de la roca
          m.material.opacity = h.bad ? .78 + Math.sin(t * 9) * .15 : h.main ? .38 + Math.sin(t * 5.5) * .16 : .16 + Math.sin(t * 5.5) * .05;
        });
      }
    }
    // cámara maqueta: perspectiva angosta, giro libre, zoom
    if (runner) {
      W.az = W.azT = 0; W.zoom = 1;
    } else {
      W.az += (W.azT - W.az) * Math.min(1, dt * 7);
    }
    camera.fov = runner ? 58 : FOV; camera.updateProjectionMatrix();
    const bd = baseDepth(W.N), hf = Math.tan(camera.fov * Math.PI / 360), asp3 = camera.aspect;
    let halfH = Math.max(W.N * .62 + 1.1 + bd * .32, (W.N * .8 + .3) / asp3) / W.zoom, el = ELEV;
    let tx = c0, ty = -.6 - bd * .3 - (W.opts.mode === 'play' ? 0 : W.N * (W.opts.preview ? .5 : .12)), tz = c0;
    const fo = W.focus && W.items.get(W.focus);
    if (runner) {
      const pz = runner.playerZ ?? 0;
      // Encuadre más cercano: Nilo queda dentro de cámara, por encima del panel inferior.
      // La cámara sigue a Kami de lado solo en parte (42 %): los cinco carriles quedan siempre a la vista.
      halfH = 3.0; el = .34; tx = ((runner.visualLane ?? runner.lane ?? 2) - (W.cols - 1) / 2) * .42;
      ty = .12 + (runner.camY || 0); tz = pz - 4.0;
    }
    if (fo?.sprite) { fo.sprite.getWorldPosition(tmp); halfH = fo.size * 1.25; el = .32; tx = tmp.x; ty = tmp.y + fo.size * .45; tz = tmp.z; }
    else if (W.opts.closeUp && W.opts.selected && !W.grabbing) { const so = W.items.get(W.opts.selected); if (so) { so.group.getWorldPosition(tmp); halfH *= .72; tx += (tmp.x - tx) * .6; tz += (tmp.z - tz) * .6; ty = tmp.y - halfH * .18; } }
    const a = runner ? 0 : W.az + (W.dragging ? 0 : Math.sin(t * .22) * .02), D = runner ? 9.2 : halfH / hf * 1.02;
    const want = runner
      ? new THREE.Vector3(tx, ty + 3.7 * CAMZ, tz + 10.8 * CAMZ)  // más alejada y con más ángulo: se ve todo el ancho y más camino por delante
      : new THREE.Vector3(tx + Math.sin(a) * Math.cos(el) * D, ty + Math.sin(el) * D, tz + Math.cos(a) * Math.cos(el) * D);
    const look = new THREE.Vector3(tx, ty, tz);
    W.cam ??= { p: want.clone(), l: look.clone() };
    const k = Math.min(1, dt * (fo ? 3.2 : 6)); W.cam.p.lerp(want, k); W.cam.l.lerp(look, k);
    camera.position.copy(W.cam.p); camera.lookAt(W.cam.l); camera.far = D * 3 + 60; camera.updateProjectionMatrix();
    const camAz = Math.atan2(camera.position.x - W.cam.l.x, camera.position.z - W.cam.l.z);
    // recortes: miran a la cámara y se mecen con el viento
    W.wind = .35 + .25 * Math.sin(t * .5) + rk * .5;
    if (W.pvMesh) W.pvMesh.rotation.y = camAz;
    W.tufts.forEach(m => { m.rotation.y = camAz; m.rotation.z = Math.sin(t * 2.3 + m.userData.p) * .14 * (.5 + W.wind) - W.wind * .1; });
    if (W.driftM?.size) for (const k in driftT) { const sp = DRIFT_SPEED[k]; driftT[k].r.map.offset.x = -(t * sp % 1); driftT[k].l.map.offset.x = t * sp % 1; }
    W.foams.forEach(f => { const s = 1 + Math.round(Math.sin(t * 5 + f.userData.p) * 2) * .06; f.scale.set(1, s, 1); });
    seaClouds.forEach(m => { const u = m.userData; u.a += u.v * dt * .1; const R = W.N * .9 + 3; m.position.set(c0 + Math.cos(u.a) * R, -bd * .75 - 1 - u.y * 1.4, c0 + Math.sin(u.a) * R); m.rotation.y = camAz; m.material.color.copy(cc); });
    const lit = []; blobs.n = 0;
    W.items.forEach(o => {
      if (W.opts.runner && !o.group.visible) return;
      if (o.d.mv) o.group.position.x = moverLane(o.d.mv) - (W.cols - 1) / 2;
      const d = o.d;
      if (d.kind === 'obstacle') {
        o.group.rotation.y = Math.sin(t * 1.1 + (d.y || 0)) * .035;
        if (d.obstacle === 'boat') o.group.position.y = W.tY(d.x,d.y) + .05 + Math.sin(t * 2.2) * .035;
      } else if (o.mon) {
        const w = o.wander;
        if (d.kind === 'mon' && t > w.next) { const ax = Math.max(.1, d.w / 2 - .32), az2 = Math.max(.1, d.h / 2 - .32); w.tx = (Math.random() * 2 - 1) * ax; w.tz = (Math.random() * 2 - 1) * az2; w.next = t + 2 + Math.random() * 4; }
        const vx = (w.tx - w.x) * 1.2 * dt, vz = (w.tz - w.z) * 1.2 * dt; w.x += vx; w.z += vz;
        const isRunner = W.opts.runner?.playerId === d.id; const moving = isRunner || Math.hypot(vx, vz) > .002, side = vx * Math.cos(camAz) - vz * Math.sin(camAz); if (Math.abs(side) > .0015) o.flip = side > 0 ? 1 : -1;
        o.still = d.still; animSprite(o, t, dt, moving && !d.still);
        if (o.frames) {
          const R = W.opts.runner, sailing = R?.boatId === d.id && R.onBoat;
          const st = (isRunner ? (R.started || R.hidden /* oculto en el inicio ya queda corriendo: aparece sin girar */) && !R.gameOver : sailing) ? 'run' : 'idle', set = o.frames[st] || o.frames.idle;
          const fk = o.frames[st] ? st : 'idle', fi = Math.floor(t * (d.fps || 10) * (isRunner ? (R.speed || 1.2) / 1.25 : 1)) % set.length;
          const frTex = (k, i) => { const a = o.frames[k]; return a[i] || (a[i] = paperTexture(o.fsvg[k][i])); };
          const want = frTex(fk, fi), fr = want.userData.ok ? (o.shownTex = want) : o.shownTex;
          if (o.state && o.state !== st) o.turn = 1; o.state = st;
          if (isRunner && R.noTurn) o.turn = 0; // recién aterrizado del salto del inicio: ya viene de espaldas, sin giro   // giro de papel al cambiar de pose
          o.turn = Math.max(0, o.turn - dt * 4);
          const ak = o.frames[st === 'run' ? 'idle' : 'run'] ? (st === 'run' ? 'idle' : 'run') : fk, alt = o.turn > .5 ? frTex(ak, 0) : null, shown = alt && alt.userData.ok ? alt : fr;
          if (o.sprite.material.map !== shown) { o.sprite.material.map = o.sprite.material.emissiveMap = shown; o.sprite.customDepthMaterial.map = shown; }
          o.sprite.scale.x *= Math.abs(Math.cos(o.turn * Math.PI));
          const lean = THREE.MathUtils.clamp(R?.lean || 0, -1, 1);
          if (isRunner) o.sprite.rotation.z += -lean * .35;
          if (sailing && R.rideType === 'train') { o.sprite.rotation.z = -lean * .22; o.sprite.position.y += Math.abs(Math.sin(t * 20)) * .014 * o.size; }
          else if (sailing) { o.sprite.rotation.z = Math.sin(t * 2.6) * .07 - lean * .45; o.sprite.position.y += Math.sin(t * 3.2) * .035 * o.size; }
        }
        o.sprite.position.x = w.x; o.sprite.position.z = w.z; o.sprite.rotation.y = camAz;
        o.blob.x = w.x; o.blob.z = w.z;
        o.sprite.material.emissiveIntensity = (d.insp ? .62 : .42) - night * .14 + (d.insp ? Math.sin(t * 4) * .08 : 0);
      } else if (o.sprite && !o.flat) {
        o.sprite.rotation.y = camAz; if (o.amp) o.sprite.rotation.z = (Math.sin(t * 2.3 + o.ph0) * o.amp * (.5 + W.wind) - W.wind * o.amp * .7);
      }
      if (o.blob && o.group.visible) { const gp = o.group.position; blobs.add(gp.x + o.blob.x, gp.y + .012, gp.z + o.blob.z, o.blob.sx, o.blob.sz, o.blob.op); }
      const gl = o.glow; if (gl && (night > .15 || gl.always)) { o.group.getWorldPosition(tmp); lit.push({ x: tmp.x, y: tmp.y + .7, z: tmp.z, ...gl }); }
    });
    blobs.flush();
    if (!W.opts.runner) applyLights(lit, night, t);
    // luciérnagas
    fmat.opacity = night * (1 - rk * .7);
    if (fmat.opacity > .01) { const P = fg.attributes.position, R = W.N * .42; fseeds.forEach((s, i) => P.setXYZ(i, c0 + Math.sin(t * .23 * (1 + s % 1) + s) * R, .4 + .45 * (.5 + .5 * Math.sin(t * .9 + s * 3)), c0 + Math.cos(t * .19 * (1 + s % 1) + s * 1.7) * R)); P.needsUpdate = true; }
    // pétalos
    const sak = [...W.items.values()].filter(o => o.d.t === 'sakura'); W.petalT = (W.petalT || 0) - dt;
    if (sak.length && W.petalT <= 0) { W.petalT = .3 / Math.max(.4, W.wind); const p = petals.find(p => !p.visible); if (p) { sak[Math.random() * sak.length | 0].group.getWorldPosition(tmp); p.position.set(tmp.x + (Math.random() - .5) * 1.2, tmp.y + 1.3 + Math.random() * .4, tmp.z + (Math.random() - .5) * 1); p.userData = { life: 1, s: Math.random() * 6 }; p.visible = true; } }
    petals.forEach(p => { if (!p.visible) return; p.userData.life -= dt * .28; p.position.y -= dt * .32; p.position.x += dt * W.wind * .45; p.rotation.set(t * 2 + p.userData.s, t * 1.3, t * 1.7); if (p.userData.life <= 0) p.visible = false; });
    // ondas y lluvia
    W.ringT = (W.ringT || 0) - dt;
    if (W.ringT <= 0 && W.waters?.length) { W.ringT = (rk > .5 ? .12 : .7) + Math.random() * .4; const r = rings.find(r => !r.visible); if (r) { const [x, y, z] = W.waters[Math.random() * W.waters.length | 0]; r.position.set(x + (Math.random() - .5) * .7, y + .02, z + (Math.random() - .5) * .7); r.userData.life = 1; r.visible = true; } }
    rings.forEach(r => { if (!r.visible) return; r.userData.life -= dt * .7; const s = .08 + (1 - r.userData.life) * .42; r.scale.set(s, s, s); r.material.opacity = Math.max(0, r.userData.life) * .8; if (r.userData.life <= 0) r.visible = false; });
    rain.visible = rk > .05; rain.material.opacity = .55 * rk;
    if (rain.visible) { for (let i = 0; i < RN; i++) { const o = i * 6; rpos[o] += dt * W.wind * .4; rpos[o + 3] += dt * W.wind * .4; rpos[o + 1] -= dt * 9; rpos[o + 4] -= dt * 9; if (rpos[o + 4] < -.2) drop(i, false); } rg.attributes.position.needsUpdate = true; rain.position.set(c0, 0, c0); }
  };
  return E.worlds.sanct = W;
}
const baseDepth = N => { let n = 0; for (let j = 1; N - 2 * j >= 5; j++) n++; return .66 + n * TIER_H; };

// Isla de casillas: cada una con su tipo, altura y rampa; cascadas donde el agua cae; base escalonada
function buildIsland(W, cols, rows, tiles, items) {
  const { island } = W;
  island.traverse(o => { if (o.geometry && !o.userData.keepGeo) o.geometry.dispose?.(); });
  island.clear(); W.tops.clear(); W.tufts = []; W.foams = []; W.waters = [];
  W.cols = cols; W.rows = rows; W.N = Math.max(cols, rows);
  const ox = (cols - 1) / 2, oz = (rows - 1) / 2; W.center = 0;
  const T = (x, y) => ({ g: W.opts.runner ? 'empty' : 'grass', h: 0, r: null, ...(tiles[x + ',' + y] || {}) });
  const tY = (x, y) => { const t = T(x, y); return t.g === 'water' ? t.h * LV - .12 : t.g === 'deep' ? t.h * LV - .17 : t.h * LV + (t.r ? LV / 2 : (hash(x, y, 13) - .5) * .06); };
  W.tY = tY;
  const occ = new Set(); items.forEach(d => { if (d.kind === 'obj') for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) occ.add((d.x + i) + ',' + (d.y + j)); });
  const slab = new THREE.BoxGeometry(1, SLAB, 1), wSlab = new THREE.BoxGeometry(.985, SLAB, .985), lvBox = new THREE.BoxGeometry(1, LV, 1);
  const corner = (x, y) => { const sx = x === 0 ? -1 : x === cols - 1 ? 1 : 0, sz = y === 0 ? -1 : y === rows - 1 ? 1 : 0; return sx && sz ? [sx, sz] : null; };
  const cornerGeo = (h, c) => extrudeY(roundSquare(1, 1, [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([px, py]) => px === c[0] && py === c[1] ? .32 : 0)), h);
  let rampGeo = null;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const t = T(x, y), wx = x - ox, wz = y - oz, c = corner(x, y);
    if (t.r) { const n = T(x + t.r[0], y + t.r[1]); if (x + t.r[0] < 0 || y + t.r[1] < 0 || x + t.r[0] >= cols || y + t.r[1] >= rows || n.g === 'water' || n.h !== t.h + 1) t.r = null; }
    const base = tY(x, y) - SLAB / 2, mat = t.g === 'water' ? waterMat() : gMat(GROUND_C[t.g] || GROUND_C.grass);
    let top;
    if (t.r) {
      if (!rampGeo) { const s = new THREE.Shape(); s.moveTo(-.5, -SLAB); s.lineTo(.5, -SLAB); s.lineTo(.5, LV); s.lineTo(-.5, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); rampGeo = boxUV(g); }
      top = new THREE.Mesh(rampGeo, mat); top.rotation.y = Math.atan2(-t.r[1], t.r[0]); top.position.set(wx, t.h * LV, wz); edges(top, island);
    } else { top = new THREE.Mesh(c ? cornerGeo(SLAB, c) : t.g === 'water' ? wSlab : slab, mat); top.position.set(wx, base, wz); if (c && t.g === 'water') top.scale.set(.985, 1, .985); }
    top.castShadow = top.receiveShadow = true; top.userData = { x, y, base, water: t.g === 'water' }; island.add(top); W.tops.set(x + ',' + y, top);
    if (t.g === 'water') W.waters.push([wx, tY(x, y), wz]);
    if (t.mark) { const m = new THREE.Mesh(runnerGeo.rail ||= new THREE.PlaneGeometry(1, 1), markMaterial(t.mark)); m.rotation.x = -Math.PI / 2; m.position.set(wx, tY(x, y) + .012, wz); m.receiveShadow = true; m.userData.keepGeo = true; island.add(m); }
    for (let l = 0; l < t.h; l++) { const m = new THREE.Mesh(c ? cornerGeo(LV, c) : lvBox, gMat(STRATA[Math.min(l, 2)])); m.position.set(wx, -SLAB + l * LV + LV / 2, wz); m.castShadow = m.receiveShadow = true; island.add(m); edges(m, island); }
    // cascadas: el agua alta cae hacia el agua más baja o por el borde de la isla
    if (t.g === 'water' && t.h > 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, out = nx < 0 || ny < 0 || nx >= cols || ny >= rows, n = out ? null : T(nx, ny);
      let bottom = null; if (out) bottom = -SLAB - .7; else if (n.g === 'water' && n.h < t.h) bottom = tY(nx, ny);
      if (bottom === null) continue;
      const topY = tY(x, y) - .02, hh = topY - bottom, fm = new THREE.Mesh(new THREE.PlaneGeometry(.84, hh), fallMat());
      fm.position.set(wx + dx * .51, (topY + bottom) / 2, wz + dy * .51); fm.rotation.y = Math.atan2(dx, dy); fm.castShadow = true; island.add(fm); edges(fm, island);
      if (!out) { const fw = .98, fh = fw * paper.artAspect('espuma'), fg2 = new THREE.PlaneGeometry(fw, fh); fg2.translate(0, fh * .3, 0); const f = new THREE.Mesh(fg2, foamMat()); f.position.set(wx + dx * .53, bottom - .04, wz + dy * .53); f.rotation.y = Math.atan2(dx, dy); f.userData.p = Math.random() * 6; island.add(f); W.foams.push(f); }
    }
    // matas de pasto de papel
    if ((t.g === 'grass' || t.g === 'moss') && !t.r && !occ.has(x + ',' + y) && !(W.opts.runner && x >= 1 && x <= 3)) {
      const n = 2 + Math.floor(hash(x, y, 21) * 3);
      for (let i = 0; i < n; i++) {
        const id = hash(x, y, 40 + i) > .86 && t.g === 'grass' ? 'florcita' : t.g === 'moss' ? 'matam' : 'mata';
        const offx = (hash(x, y, 30 + i) - .5) * .8, offz = (hash(x, y, 60 + i) - .5) * .8;
        if (c && offx * c[0] > .1 && offz * c[1] > .1) continue;
        const m = paperProp(id, id === 'florcita' ? .13 : .2 + hash(x, y, 50 + i) * .08, false); m.position.set(wx + offx, tY(x, y), wz + offz); m.userData.p = hash(x, y, 70 + i) * 6; island.add(m); W.tufts.push(m);
      }
    }
  }
  // Deriva (marea / viento / desvío): flechas de papel en las filas afectadas (se deslizan en su dirección) + señales de aviso 4 y 2 filas antes
  W.driftM = new Map();
  if (W.opts.runner && W.opts.drift) {
    const geo = new THREE.PlaneGeometry(.86, .86), kindOf = y => W.opts.zone?.[y];
    const rowD = {}, rowX = {};
    for (const key of Object.keys(W.opts.drift)) { // drift['x,y'] = ±1: solo las casillas marcadas tienen corriente
      const [x, y] = key.split(',').map(Number), d = W.opts.drift[key], kind = kindOf(y); if (!d || y < 0 || y >= rows || x < 0 || x >= cols || !DRIFT_PAINT[kind]) continue;
      const tex = driftTex(kind);
      const m = new THREE.Mesh(geo, d > 0 ? tex.r : tex.l); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.userData.keepGeo = true;
      m.position.set(x - ox, (kind === 'sky' ? DRIFT_SKY_Y : tY(x, y)) + .05, y - oz); island.add(m); W.driftM.set(x + ',' + y, m);
      (rowX[y] ||= []).push(x); rowD[y] = d;
    }
    const ys = Object.keys(rowD).map(Number).sort((a, b) => a - b);
    for (const ey of ys.filter(v => rowD[v + 1] === undefined)) {
      const d = rowD[ey], kind = kindOf(ey), mkSign = { sea: buoyMesh, sky: windsockMesh, rail: switchSignMesh }[kind]; if (!mkSign) continue;
      const avg = rowX[ey].reduce((a, b) => a + b, 0) / rowX[ey].length, sides = rowX[ey].length >= cols ? [-.72, cols - 1 + .72] : avg < (cols - 1) / 2 - .01 ? [-.72] : avg > (cols - 1) / 2 + .01 ? [cols - 1 + .72] : [-.72, cols - 1 + .72];
      [ey + 4, ey + 2].forEach(by => { if (by >= rows) return; sides.forEach(bx => {
        const g = mkSign(d); g.position.set(bx - ox, tY(Math.min(cols - 1, Math.max(0, Math.round(bx))), by) + .02, by - oz); island.add(g); });
      });
    }
  }
  // base: meseta invertida, cada escalón un anillo más chico
  let yy = -SLAB + .04;
  const tiers = [{ w: cols - .06, d: rows - .06, h: .34, c: '#9A7550' }, { w: cols - .1, d: rows - .1, h: .32, c: '#8E857A' }];
  for (let j = 1; Math.min(cols, rows) - 2 * j >= 5; j++) tiers.push({ w: cols - 2 * j, d: rows - 2 * j, h: TIER_H, c: j % 2 ? '#857C71' : '#8E857A' });
  tiers.forEach(tr => { const r = Math.min(.32, Math.min(tr.w, tr.d) * .3), m = new THREE.Mesh(extrudeY(roundSquare(tr.w, tr.d, [r, r, r, r]), tr.h), gMat(tr.c)); m.position.set(0, yy - tr.h / 2, 0); m.castShadow = m.receiveShadow = true; island.add(m); edges(m, island); yy -= tr.h; });
  const s = W.scene.children.find(o => o.isDirectionalLight)?.shadow.camera; if (s) { const r = W.N / 2 + 3.5; Object.assign(s, { left: -r, right: r, top: r, bottom: -r, near: .5, far: 45 }); s.updateProjectionMatrix(); }
}
const toWorld = (W, d) => {
  const ox = (W.cols - 1) / 2, oz = (W.rows - 1) / 2, cx = d.x + (d.w - 1) / 2 - ox, cz = d.y + (d.h - 1) / 2 - oz;
  let y = -1; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) y = Math.max(y, W.tY(d.x + i, d.y + j));
  return [cx, y, cz];
};
function runnerObstacleMesh(type) {
  const g = new THREE.Group();
  const mat = c => new THREE.MeshStandardMaterial({color:c,roughness:.78,metalness:.04});
  const hull = mat(type === 'boat' ? '#B94D36' : '#D94B35');
  const trim = mat('#F5E7C8'), dark = mat('#34333B'), glass = mat('#8EC7D8'), tire = mat('#24242A');
  if (type === 'rock') {
    const stone=mat('#777B80'), shade=mat('#555B62');
    const a=mesh(new THREE.DodecahedronGeometry(.43,0),stone,-.12,.34,0);a.scale.set(1.15,1.05,.92);
    const b=mesh(new THREE.DodecahedronGeometry(.3,0),shade,.2,.24,-.12);b.scale.set(1.05,.8,1);
    g.add(a,b);
  } else if (type === 'boat') {
    g.add(mesh(new THREE.BoxGeometry(1.15,.22,.62),hull,0,.23,0));
    const bow=mesh(new THREE.ConeGeometry(.39,.56,4),hull,0,.23,-.48); bow.rotation.x=Math.PI/2; bow.rotation.z=Math.PI/4; g.add(bow);
    g.add(mesh(new THREE.BoxGeometry(.48,.32,.42),trim,0,.48,.08),mesh(new THREE.BoxGeometry(.055,.55,.055),dark,0,.83,.05),mesh(new THREE.BoxGeometry(.34,.2,.035),trim,0,.95,.05),mesh(new THREE.BoxGeometry(1.12,.035,.65),trim,0,.12,0));
  } else {
    g.add(mesh(new THREE.BoxGeometry(1.05,.32,.62),hull,0,.38,0),mesh(new THREE.BoxGeometry(.56,.28,.53),glass,0,.66,.02),mesh(new THREE.BoxGeometry(.5,.045,.56),trim,0,.49,-.01));
    for(const z of [-.23,.23]) for(const x of [-.34,.34]) { const w=mesh(new THREE.CylinderGeometry(.13,.13,.09,12),tire,x,.2,z); w.rotation.z=Math.PI/2; g.add(w); }
    for(const z of [-.316,.316]) g.add(mesh(new THREE.BoxGeometry(.18,.08,.025),trim,0,.39,z));
  }
  g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});
  return g;
}
function updateItem(W, o, d, OBJ) {
  const key = `${d.kind}|${d.svg || d.t}|${d.w}x${d.h}|${d.lv || 0}`;
  if (key !== o.key) {
    o.group.clear(); o.sprite = o.blob = null; o.mon = false; o.flat = false; o.glow = null; o.amp = 0; o.key = key;
    if (d.kind === 'mon' || d.kind === 'egg' || d.kind === 'paper') {
      const size = 1.0 * (1 + .34 * (Math.max(d.w, d.h) - 1) + .12 * (Math.min(d.w, d.h) - 1));
      const s = makeSprite(d.svg, size, d.id); Object.assign(o, { sprite: s.sprite, blob: s.blob, size, ph: s.ph, squash: 0, hop: 0, flip: 1, flash: 0, mon: true });
      o.group.add(s.group);
      // Recortes animados: d.frames = { idle:[svg…], run:[svg…] } (personaje que corre, barco que navega)
      // Las texturas se piden bajo demanda (cada SVG tarda en rasterizar); 'run' se precarga primero. Mientras un cuadro no está listo se sigue mostrando el anterior (nunca queda invisible).
      o.fsvg = d.frames || null; o.frames = d.frames ? Object.fromEntries(Object.entries(d.frames).map(([k, v]) => [k, new Array(v.length).fill(null)])) : null; o.frameKey = ''; o.turn = 0; o.shownTex = o.sprite.material.map;
      if (o.frames) { const want = (o.fsvg.run || []).concat(o.fsvg.idle ? [o.fsvg.idle[0]] : []); want.forEach(sv => paperTexture(sv)); }
    } else if (d.kind === 'obstacle') { const m = runnerObstacleMesh(d.obstacle); m.traverse(n => n.userData.id = d.id); o.group.add(m); o.sprite = m; o.size = 1.2; o.blob = { x: 0, z: 0, sx: d.obstacle === 'rock' ? .95 : 1.35, sz: .75, op: .9 };
    } else {
      const def = OBJ?.[d.t] || {}, id = def.art || 'roca', lvK = 1 + ((d.lv || 1) - 1) * .05;
      if (def.flat) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w * .96, d.h * .96 * (d.h > d.w ? 1 : .96)), propMat(id).front); m.rotation.x = -Math.PI / 2; m.position.y = .015; m.receiveShadow = true;
        if (d.w < d.h) m.rotation.z = Math.PI / 2;
        m.userData.id = d.id; o.group.add(m); o.sprite = m; o.flat = true; o.size = .3;
      } else {
        const art = paper.art(id), w = d.t === 'bridge' ? 2 * art.width / (art.width - 42) : (ART_W[id] || .9) * Math.max(d.w, 1) * lvK;
        const m = paperProp(id, w); m.userData.id = d.id; o.group.add(m); o.sprite = m; o.size = w * paper.artAspect(id) * .9;
        o.blob = { x: 0, z: 0, sx: w * .8, sz: w * .42, op: 1 };
        o.amp = { pino: .03, bambu: .06, arbusto: .025, flores: .07, cerezo: .035, arbol: .03, nobori: .06, chochin: .03 }[id] || 0;
      }
      o.glow = GLOW[id] || null; o.ph0 = Math.random() * 7;
    }
  }
  o.d = d;
  const [cx, cy, cz] = toWorld(W, d); o.group.position.set(cx, cy + (d.lift || 0), cz);
}
// Casilla del santuario bajo un punto de la pantalla (para soltar objetos arrastrados desde la Mochila)
export function tileAtScreen(cx, cy) {
  const W = E?.worlds.sanct; if (!W || E.W !== W) return null;
  const r = E.renderer.domElement.getBoundingClientRect(); if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
  E.ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), W.camera);
  const h = E.ray.intersectObjects([...W.tops.values()], false)[0]; return h ? { x: h.object.userData.x, y: h.object.userData.y } : null;
}
// Destello sobre la casilla recién pintada
export function flashTile(x, y) {
  const W = E?.worlds.sanct; if (!W?.tY) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.96, .96), new THREE.MeshBasicMaterial({ color: '#FFFDF6', transparent: true, opacity: .7, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x - (W.cols - 1) / 2, W.tY(x, y) + .06, y - (W.rows - 1) / 2); m.renderOrder = 6; W.fx.add(m);
  const t0 = performance.now(), step = () => { const k = (performance.now() - t0) / 380; if (k >= 1) { W.fx.remove(m); m.geometry.dispose(); return; } m.material.opacity = .7 * (1 - k); requestAnimationFrame(step); }; step();
}
export function setFocus(id) { const W = E?.worlds.sanct; if (W) W.focus = id; }
export function rotateCam(dir) { const W = E?.worlds.sanct; if (!W) return; W.azT = Math.round((W.azT - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4 + dir * Math.PI / 2; }
export function zoomCam(k) { E?.worlds.sanct?.zoomBy(k); }
export function runnerLaneAtScreen(cx, cy) {
  const W = E?.worlds.sanct; if (!W?.opts?.runner) return null;
  const r = E.renderer.domElement.getBoundingClientRect();
  E.ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), W.camera);
  const R = W.opts.runner;
  if (R.steerY != null) { // en el aire el dedo apunta al plano del cielo, no al suelo
    const pt = new THREE.Vector3();
    if (E.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -R.steerY), pt)) return Math.max(0, Math.min(W.cols - 1, Math.round(pt.x + (W.cols - 1) / 2)));
    return null;
  }
  const hit = E.ray.intersectObjects([...W.tops.values()], false)[0];
  return hit?.object?.userData?.x ?? null;
}
// Pequeñas reacciones del personaje/barco (premios): 'hop' salta, 'squash' se aplasta
// ── Ventana de render del runner ──
// Solo se dibujan las filas cercanas: lo que queda detrás se saca de la escena y lo lejano espera oculto.
const RUN_AHEAD = 34, RUN_BEHIND = 7;
function runnerIndex(W) {
  const oz = (W.rows - 1) / 2, B = W.rowB = new Map(), I = W.rowItems = new Map();
  const put = (M, row, o) => { let a = M.get(row); if (!a) M.set(row, a = []); a.push(o); };
  W.island.children.forEach(o => {
    const g = o.geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox.max.z - g.boundingBox.min.z > 3 || g.boundingBox.max.x - g.boundingBox.min.x > 3) return;   // base de la isla
    put(B, Math.round(o.position.z + oz), o); o.visible = false;
  });
  W.ov.children.forEach(o => { if (o.userData.row != null) { put(B, o.userData.row, o); o.visible = false; } });
  // Bordes de las casillas con altura/rampa: antes una línea por pieza; ahora una sola por fila (misma geometría, unida)
  B.forEach((list, row) => {
    const ls = list.filter(o => o.isLineSegments && o.material === edgeMat); if (ls.length < 2) return;
    const pos = []; const v = new THREE.Vector3();
    ls.forEach(o => { o.updateMatrix(); const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z); } W.island.remove(o); o.geometry.dispose(); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.LineSegments(g, edgeMat); m.visible = false; W.island.add(m);
    B.set(row, list.filter(o => !ls.includes(o)).concat(m));
  });
  tileBatchInit(W);
  W.items.forEach((o, id) => { if (id === W.opts.runner.playerId) return; put(I, Math.round(o.group.position.z + oz), id); o.group.visible = false; });
  W.showLo = W.rows; W.cullHi = W.rows;
}
// ── Lotes de casillas del runner ──
// Antes cada casilla era una malla con su propia orden de dibujo (~200 por cuadro, lo que más calentaba el teléfono).
// Las casillas siguen existiendo (para los toques y la lógica del juego), pero en la capa 1, que la cámara no dibuja;
// se pintan en lotes: una InstancedMesh por combinación de forma + material (pasto, agua, arena, cielo…) → ~5–10 órdenes.
const TILE_LAYER = 1;
function tileBatchInit(W) {
  W.tb = { on: new Set(), meshes: new Map(), dirty: true };
  W.tops.forEach(o => tileBatchAdd(W, o));
}
function tileBatchAdd(W, o) { if (!W.tb || !o?.isMesh) return; o.layers.set(TILE_LAYER); W.tb.on.add(o); W.tb.dirty = true; }
const shown = o => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p.isScene) return true; } return !!o.parent; };
function tileBatchFlush(W) {
  const B = W.tb; if (!B?.dirty) return; B.dirty = false;
  const groups = new Map();
  for (const o of B.on) {
    if (!o.parent) { B.on.delete(o); continue; } if (!shown(o)) continue;
    const k = o.geometry.uuid + '|' + o.material.uuid; let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(o);
  }
  B.meshes.forEach((im, k) => { if (!groups.has(k)) im.count = 0; });
  groups.forEach((list, k) => {
    let im = B.meshes.get(k);
    if (!im || im.instanceMatrix.count < list.length) {
      if (im) { im.parent?.remove(im); im.dispose(); }
      im = new THREE.InstancedMesh(list[0].geometry, list[0].material, Math.max(48, list.length * 2));
      im.frustumCulled = false; im.userData.keepGeo = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.raycast = () => {}; // los toques van a las casillas, no al lote
      W.island.add(im); B.meshes.set(k, im);
    }
    list.forEach((o, i) => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.count = list.length; im.instanceMatrix.needsUpdate = true;
  });
}
// ── Lotes de láminas repetidas (monedas y otras iguales) ──
// Las láminas que comparten dibujo (≥ 6 en pista, como las monedas) se pintan en una sola orden. La lámina original sigue
// existiendo (animación, toques, recogida) en la capa 1; el lote copia su posición del cuadro anterior (imperceptible).
const SB_MIN = 6;
function spriteBatchFlush(W) {
  const groups = W.sbG || (W.sbG = new Map()), by = new Map();
  W.items.forEach(o => { const sp = o.sprite; if (!o.mon || o.frames || !sp?.isMesh || !sp.material?.map) return; const k = sp.material.map.uuid; let a = by.get(k); if (!a) by.set(k, a = []); a.push(o); });
  by.forEach((list, k) => {
    if (list.length < SB_MIN) { list.forEach(o => o.sprite.layers.set(0)); const g = groups.get(k); if (g) g.im.count = 0; return; }
    let g = groups.get(k);
    if (!g || g.im.instanceMatrix.count < list.length) {
      if (g) { g.im.parent?.remove(g.im); g.im.dispose(); }
      const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
      const im = new THREE.InstancedMesh(geo, list[0].sprite.material.clone(), Math.max(64, list.length * 2));
      im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.raycast = () => {}; W.scene.add(im); groups.set(k, g = { im });
    }
    let n = 0; for (const o of list) { o.sprite.layers.set(TILE_LAYER); if (shown(o.sprite)) g.im.setMatrixAt(n++, o.sprite.matrixWorld); }
    g.im.count = n; g.im.instanceMatrix.needsUpdate = true;
  });
  groups.forEach((g, k) => { if (!by.has(k)) g.im.count = 0; });
}
function runnerWindow(W, cur) {
  if (!W.rowB) return;
  const lo = Math.max(0, cur - RUN_AHEAD), hi = cur + RUN_BEHIND;
  while (W.showLo > lo) {
    const r = --W.showLo;
    W.rowB.get(r)?.forEach(o => { o.visible = true; });
    W.rowItems.get(r)?.forEach(id => { const o = W.items.get(id); if (o) o.group.visible = true; });
    if (W.tb) W.tb.dirty = true;
  }
  while (W.cullHi > hi + 1) {
    const r = --W.cullHi;
    W.rowB.get(r)?.forEach(o => { o.parent?.remove(o); W.tb?.on.delete(o); }); W.rowB.delete(r); if (W.tb) W.tb.dirty = true;
    for (let x = 0; x < W.cols; x++) { W.tops.delete(x + ',' + r); W.floats?.delete(x + ',' + r); }
    W.rowItems.get(r)?.forEach(id => { const o = W.items.get(id); if (o && !o.d.frames) { W.world.remove(o.group); W.items.delete(id); } }); W.rowItems.delete(r);
  }
}
export function runnerHideItems(ids) { const W = E?.worlds.sanct; ids.forEach(id => { const o = W?.items.get(id); if (o) o.group.visible = false; }); }
// Diagnóstico (?debug): qué se dibuja en cada cuadro, agrupado por tipo de objeto (las mallas visibles dentro de la cámara)
export function drawBreakdown() {
  const W = E?.worlds.sanct; if (!W) return null; const out = {}, fr = new THREE.Frustum(), m = new THREE.Matrix4();
  m.multiplyMatrices(W.camera.projectionMatrix, W.camera.matrixWorldInverse); fr.setFromProjectionMatrix(m);
  const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  W.scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isLineSegments || o.isPoints) || !vis(o)) return;
    if (!o.layers.test(W.camera.layers)) return;
    if (o.frustumCulled !== false && o.geometry && !fr.intersectsObject(o)) return;
    let k = o.isInstancedMesh ? 'instanced' : o.isSprite ? 'sprite' : 'mesh'; let p = o; while (p && !p.userData.id && !p.userData.kind) p = p.parent;
    k += ':' + (p?.userData.kind || (p?.userData.id ? String(p.userData.id).replace(/[0-9_.-]+$/, '').replace(/[0-9]+/g, '#') : o.name || o.material?.type || '?'));
    out[k] = (out[k] || 0) + 1; });
  if (W.bg) W.bg.scene.traverse(o => { if (!(o.isMesh || o.isSprite) || !vis(o)) return; const k = 'fondo:' + (o.name || o.material?.type || '?') + (o.material?.map ? '+tex' : ''); out[k] = (out[k] || 0) + 1; });
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}
export function runnerStats() { const W = E?.worlds.sanct; return { calls: E.renderer.info.render.calls, tris: E.renderer.info.render.triangles, tiles: W.tops.size, items: W.items.size, geo: E.renderer.info.memory.geometries, tex: E.renderer.info.memory.textures, progs: E.renderer.info.programs?.length }; }
export function runnerPulse(kind = 'squash') {
  const W = E?.worlds.sanct, R = W?.opts?.runner; if (!R) return;
  const o = W.items.get(R.onBoat && R.boatId ? R.boatId : R.playerId); if (!o) return;
  if (kind === 'hop') o.hop = 1; else o.squash = 1;
}
// Color del suelo sin construir según el mundo (llamar antes de montar la escena)
export function setGroundColor(kind, color) { GROUND_C[kind] = color; }
const runnerGeo = {};
// Obstáculos vivos: van y vienen entre dos carriles (a ↔ b) con una pausa en cada extremo
let mvShift = 0, mvFrozen = null;   // reloj propio de los obstáculos vivos: se puede congelar
const moverNow = () => (mvFrozen ?? performance.now()) - mvShift;
export function freezeMovers(on) { if (on && mvFrozen === null) mvFrozen = performance.now(); else if (!on && mvFrozen !== null) { mvShift += performance.now() - mvFrozen; mvFrozen = null; } }
export function moverLane(mv, now = moverNow()) {
  const u = ((now / 1000 + mv.phase) / mv.period) % 1, tri = u < .5 ? u * 2 : 2 - u * 2, k = Math.max(0, Math.min(1, (tri - .28) / .44));
  return mv.a + (mv.b - mv.a) * k * k * (3 - 2 * k);
}
// Pintura de pista sobre un tile ("keys" franjas de cabecera · "center" eje punteado · "L"/"R" borde amarillo con baliza), separadas por |
function markMaterial(mark) {
  const cache = runnerGeo.marks ||= {}; if (cache[mark]) return cache[mark];
  const S = 2, c = document.createElement('canvas'); c.width = c.height = 128 * S; const k = c.getContext('2d'); k.scale(S, S);
  const rr = (x, y, w, h, r, col) => { k.fillStyle = col; k.beginPath(); k.roundRect(x, y, w, h, r); k.fill(); };
  for (const part of mark.split('|')) {
    if (part === 'keys') { rr(20, 12, 24, 104, 5, '#FFF4DC'); rr(84, 12, 24, 104, 5, '#FFF4DC'); }
    if (part === 'center') rr(56, 20, 16, 88, 6, '#FFF4DC');
    if (part === 'L' || part === 'R') { const x = part === 'L' ? 12 : 116; rr(x - 5, -2, 10, 132, 0, '#F2B937'); k.fillStyle = '#FFF4DC'; k.beginPath(); k.arc(x, 64, 11, 0, 7); k.fill(); k.fillStyle = '#7FE0B8'; k.beginPath(); k.arc(x, 64, 7.5, 0, 7); k.fill(); }
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return cache[mark] = new THREE.MeshStandardMaterial({ map: tx, roughness: .9, alphaTest: .5, alphaToCoverage: true });
}
// Textura de vía entre dos "puertas" del tile. Arriba de la imagen = adelante (N); derecha = carril mayor (E).
const RAIL_PORT = { S: [64, 128], N: [64, 0], E: [128, 64], W: [0, 64], NE: [128, 0], NW: [0, 0], SE: [128, 128], SW: [0, 128] };
// Eje de la vía entre dos puertas, como puntos [x, y, tx, ty] (tangente unitaria) en un tile de 128.
// Recta si las puertas se enfrentan; arco de círculo con centro en la esquina si doblan 90° (así los dos rieles
// quedan siempre paralelos); curva suave si entra o sale por una esquina; sin salida = vía muerta hasta el centro.
function railLine(a, b) {
  const [x0, y0] = RAIL_PORT[a], N = 32, pts = [], EXT = 2;
  const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const straight = (ax, ay, bx, by, e0, e1) => { const [tx, ty] = unit(bx - ax, by - ay), L = Math.hypot(bx - ax, by - ay); for (let i = 0; i <= N; i++) { const s = -e0 + (L + e0 + e1) * i / N; pts.push([ax + tx * s, ay + ty * s, tx, ty]); } return { pts, skip: e0, tail: e1 }; };
  if (!b) { const [ux, uy] = unit(64 - x0, 64 - y0), L = a.length > 1 ? 72 : 50; return { ...straight(x0, y0, x0 + ux * L, y0 + uy * L, a.length > 1 ? 0 : EXT, 0), stop: true }; }
  const [x1, y1] = RAIL_PORT[b], diag = a.length > 1 || b.length > 1;
  if (!diag && (x0 === x1 || y0 === y1)) return straight(x0, y0, x1, y1, EXT, EXT);
  if (!diag) {
    const cx = x0 === 64 ? x1 : x0, cy = y0 === 64 ? y1 : y0, a0 = Math.atan2(y0 - cy, x0 - cx); let d = Math.atan2(y1 - cy, x1 - cx) - a0;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    const e = EXT / 64, sg = Math.sign(d);
    for (let i = 0; i <= N; i++) { const an = a0 + sg * (-e + (Math.abs(d) + 2 * e) * i / N); pts.push([cx + 64 * Math.cos(an), cy + 64 * Math.sin(an), -Math.sin(an) * sg, Math.cos(an) * sg]); }
    return { pts, skip: EXT, tail: EXT, center: [cx, cy] };
  }
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; pts.push([u * u * x0 + 2 * u * t * 64 + t * t * x1, u * u * y0 + 2 * u * t * 64 + t * t * y1, ...unit(2 * u * (64 - x0) + 2 * t * (x1 - 64), 2 * u * (64 - y0) + 2 * t * (y1 - 64))]); }
  let skip = 0, tail = 0; // las puertas de borde se pasan 2 px para que no quede una rendija entre tiles; las de esquina terminan justas
  if (a.length === 1) { const p = pts[0]; pts.unshift([p[0] - p[2] * EXT, p[1] - p[3] * EXT, p[2], p[3]]); skip = EXT; }
  if (b.length === 1) { const p = pts.at(-1); pts.push([p[0] + p[2] * EXT, p[1] + p[3] * EXT, p[2], p[3]]); tail = EXT; }
  return { pts, skip, tail };
}
// Textura de un tile de vía: entrada `a`, salida `b` (null = vía muerta) y desvíos `br` que quedaron de cambios de carril.
function railMaterial(a, b, br = []) {
  const cache = runnerGeo.rails ||= {}, key = a + '>' + b + '+' + br.join(''); if (cache[key]) return cache[key];
  const outs = [...(b ? [b] : []), ...br.filter(p => p !== b)], lines = outs.length ? outs.map(o => railLine(a, o)) : [railLine(a, null)];
  // sin fondo: solo durmientes y rieles, el tile conserva el color del piso de cada ciudad.
  // Si la vía pasa por una esquina, el dibujo ocupa 2×2 tiles para que los rieles no se corten en el borde.
  const big = [a, ...outs].some(p => p.length > 1), O = big ? 64 : 0, S = 2, size = (big ? 256 : 128) * S;
  const c = document.createElement('canvas'); c.width = c.height = size; const k = c.getContext('2d'); k.scale(S, S); k.translate(O, O);
  const GAUGE = 28, STEP = 128 / 6; // 6 durmientes por tile recto, centrados: el ritmo sigue igual de un tile al otro
  k.fillStyle = '#6B4A2E';
  for (const ln of lines) {
    const P = ln.pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum.at(-1) - ln.skip - ln.tail, n = Math.max(1, Math.round(L / STEP));
    for (let j = 0; j < n; j++) {
      const s = ln.skip + (j + .5) * L / n; let i = 1; while (i < P.length - 1 && cum[i] < s) i++;
      const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), px = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, py = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, tx = P[i][2], ty = P[i][3];
      let nx = -ty, ny = tx, lo = 46, li = 46, wo = 6, wi = 6;
      if (ln.center) { if ((ln.center[0] - px) * nx + (ln.center[1] - py) * ny < 0) { nx = -nx; ny = -ny; } li = 37; wi = 3.6; wo = 6.6; } // en la curva el durmiente se afina hacia adentro para no amontonarse
      k.beginPath(); k.moveTo(px - nx * lo - tx * wo, py - ny * lo - ty * wo); k.lineTo(px - nx * lo + tx * wo, py - ny * lo + ty * wo); k.lineTo(px + nx * li + tx * wi, py + ny * li + ty * wi); k.lineTo(px + nx * li - tx * wi, py + ny * li - ty * wi); k.closePath(); k.fill();
    }
  }
  k.lineJoin = 'round'; k.lineCap = 'butt';
  for (const [col, w] of [['#3E434B', 11], ['#D5DAE2', 3.5]]) for (const ln of lines) for (const side of [-GAUGE, GAUGE]) { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); ln.pts.forEach((p, i) => k[i ? 'lineTo' : 'moveTo'](p[0] - p[3] * side, p[1] + p[2] * side)); k.stroke(); }
  for (const ln of lines) if (ln.stop) { // tope de fin de vía
    const p = ln.pts.at(-1), bar = (col, w, h) => { k.strokeStyle = col; k.lineWidth = w; k.lineCap = 'round'; k.beginPath(); k.moveTo(p[0] + p[3] * h, p[1] - p[2] * h); k.lineTo(p[0] - p[3] * h, p[1] + p[2] * h); k.stroke(); };
    bar('#FFF4DC', 17, 38); bar('#E8452C', 10, 38);
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: .9, alphaTest: .5, alphaToCoverage: true }); mat.userData.big = big;
  return cache[key] = mat;
}
// Deriva: textura de flechas por tipo (derecha/izquierda) que se desliza por offset. sea = chevrones de agua, sky = trazos de viento, rail = flechas de aguja
const driftT = {}, DRIFT_SPEED = { sea: .22, sky: .5, rail: .3 }, DRIFT_SKY_Y = 2 * LV; // sky: los tiles de cielo flotan a 2 niveles
const DRIFT_PAINT = {
  sea(k) { k.lineCap = k.lineJoin = 'round';
    const pts = [[76, 40], [164, 128], [76, 216]]; [[70, 'rgba(20,70,110,.85)'], [44, 'rgba(255,255,255,1)']].forEach(([w, col]) => { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); pts.forEach(([px, py], i) => i ? k.lineTo(px, py) : k.moveTo(px, py)); k.stroke(); }); },
  sky(k) { k.lineCap = k.lineJoin = 'round'; // tres trazos de viento con rulo al final
    [[64, 20, 150, 0], [118, 22, 190, 1], [176, 18, 120, 0]].forEach(([y, x0, x1, curl]) => { [[30, 'rgba(70,120,175,.8)'], [17, 'rgba(255,255,255,1)']].forEach(([w, col]) => { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.moveTo(x0, y); k.lineTo(x1, y);
      if (curl) k.arc(x1, y - 22, 22, Math.PI / 2, -Math.PI * .9, true); k.stroke(); }); }); },
  rail(k) { k.lineCap = k.lineJoin = 'round'; // flecha de aguja: tallo + punta, ámbar con borde de tinta
    const draw = (w, col) => { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.moveTo(34, 128); k.lineTo(208, 128); k.moveTo(150, 70); k.lineTo(212, 128); k.lineTo(150, 186); k.stroke(); };
    draw(52, '#3a2a1c'); draw(30, '#F2B937'); },
};
function driftTex(kind) {
  if (driftT[kind]) return driftT[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256; DRIFT_PAINT[kind](c.getContext('2d'));
  const mk = flip => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); if (flip) { g.translate(256, 0); g.scale(-1, 1); } g.drawImage(c, 0, 0);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshBasicMaterial({ map: tx, alphaTest: .5, alphaToCoverage: true }); };
  return driftT[kind] = { r: mk(false), l: mk(true) };
}
// Lote de piezas de un solo color (poste, base, aros…) en UNA geometría con colores por vértice: 1 draw call por señal en vez de 3-8. Se hornea una vez por tipo.
const bakeC = {}; let _vcMat;
function bakeColored(key, build) {
  if (!bakeC[key]) {
    const t = build(); t.updateMatrixWorld(true); const pos = [], col = [], idx = []; let base = 0;
    t.traverse(o => { if (!o.isMesh) return; const g = o.geometry, pa = g.attributes.position, c = o.material.color, m = o.matrixWorld, v = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < pa.count; i++) idx.push(base + i);
      base += pa.count; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    bakeC[key] = geo;
  }
  return new THREE.Mesh(bakeC[key], _vcMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}
// Marea: banderín (palo + bandera de papel con flecha grande) que avisa de la corriente antes del tramo
const buoyC = {};
function buoyMesh(d) {
  if (!buoyC.pole) {
    buoyC.pole = new THREE.CylinderGeometry(.035, .035, .95, 6); buoyC.polem = new THREE.MeshBasicMaterial({ color: 0x3a2a1c });
    buoyC.flag = new THREE.PlaneGeometry(.62, .46); buoyC.base = new THREE.SphereGeometry(.13, 8, 6); buoyC.basem = new THREE.MeshBasicMaterial({ color: 0xE24B3B });
    const mk = dir => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const k = c.getContext('2d');
      k.fillStyle = '#F2B937'; k.fillRect(0, 0, 256, 192); k.strokeStyle = '#3a2a1c'; k.lineWidth = 14; k.strokeRect(7, 7, 242, 178);
      k.lineCap = k.lineJoin = 'round'; k.strokeStyle = '#1F5E86'; k.lineWidth = 26;
      [[70, 0], [150, 0]].forEach(([cx]) => { const a = dir > 0 ? 1 : -1; k.beginPath(); k.moveTo(cx - 26 * a, 52); k.lineTo(cx + 26 * a, 96); k.lineTo(cx - 26 * a, 140); k.stroke(); });
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }); };
    buoyC.r = mk(1); buoyC.l = mk(-1);
  }
  const g = new THREE.Group();
  const body = bakeColored('buoy', () => { const t = new THREE.Group(), b = new THREE.Mesh(buoyC.base, buoyC.basem), p = new THREE.Mesh(buoyC.pole, buoyC.polem); b.position.y = .05; p.position.y = .5; t.add(b, p); return t; });
  const f = new THREE.Mesh(buoyC.flag, d > 0 ? buoyC.r : buoyC.l); f.position.set(.31, .78, 0);
  g.add(body, f); g.traverse(o => { o.userData.keepGeo = true; o.renderOrder = 4; }); g.userData.keepGeo = true;
  return g;
}
// Viento: manga de viento de papel (palo + cono a franjas naranja/blanco que apunta hacia donde sopla)
const sockC = {};
function windsockMesh(d) {
  if (!sockC.pole) {
    sockC.pole = new THREE.CylinderGeometry(.03, .04, 1.15, 6); sockC.polem = new THREE.MeshBasicMaterial({ color: 0x3a2a1c });
    sockC.base = new THREE.SphereGeometry(.12, 8, 6); sockC.o = new THREE.MeshBasicMaterial({ color: 0xF07A2A, side: THREE.DoubleSide }); sockC.w = new THREE.MeshBasicMaterial({ color: 0xFFF4DC, side: THREE.DoubleSide });
    sockC.ring = new THREE.TorusGeometry(.17, .025, 5, 12);
  }
  const g = new THREE.Group(), a = d > 0 ? 1 : -1;
  g.add(bakeColored('sock' + a, () => { const t = new THREE.Group();
    const b = new THREE.Mesh(sockC.base, sockC.polem); b.position.y = .05;
    const p = new THREE.Mesh(sockC.pole, sockC.polem); p.position.y = .58; t.add(b, p);
    const sock = new THREE.Group(); sock.position.set(0, 1.08, 0); sock.rotation.z = -a * .12;
    for (let i = 0; i < 4; i++) { const r0 = .17 - i * .03, r1 = .17 - (i + 1) * .03, seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, .17, 10, 1, true), i % 2 ? sockC.w : sockC.o);
      seg.rotation.z = a * Math.PI / 2; seg.position.x = a * (.1 + i * .17); sock.add(seg); }
    const ring = new THREE.Mesh(sockC.ring, sockC.polem); ring.rotation.y = Math.PI / 2; ring.position.x = a * .02; sock.add(ring); t.add(sock); return t; }));
  g.traverse(o => { o.userData.keepGeo = true; o.renderOrder = 4; }); g.userData.keepGeo = true;
  return g;
}
// Desvío: señal ferroviaria de papel (poste + placa con flecha grande y farol) que avisa de la aguja antes del tramo
const swC = {};
function switchSignMesh(d) {
  if (!swC.pole) {
    swC.pole = new THREE.CylinderGeometry(.035, .035, .9, 6); swC.polem = new THREE.MeshBasicMaterial({ color: 0x3a2a1c });
    swC.foot = new THREE.BoxGeometry(.2, .1, .2); swC.footm = new THREE.MeshBasicMaterial({ color: 0x8A8F98 }); swC.plate = new THREE.PlaneGeometry(.58, .58);
    swC.lamp = new THREE.SphereGeometry(.07, 8, 6); swC.lampm = new THREE.MeshBasicMaterial({ color: 0xE24B3B });
    const mk = dir => { const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d');
      k.fillStyle = '#FFF4DC'; k.fillRect(0, 0, 256, 256); k.strokeStyle = '#3a2a1c'; k.lineWidth = 16; k.strokeRect(8, 8, 240, 240);
      k.fillStyle = '#E8452C'; k.beginPath(); k.arc(128, 54, 20, 0, 7); k.fill(); k.stroke();
      k.save(); if (dir < 0) { k.translate(256, 0); k.scale(-1, 1); } k.lineCap = k.lineJoin = 'round';
      [[30, '#3a2a1c'], [16, '#F2B937']].forEach(([w, col]) => { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.moveTo(46, 170); k.lineTo(190, 170); k.moveTo(142, 124); k.lineTo(196, 170); k.lineTo(142, 216); k.stroke(); }); k.restore();
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }); };
    swC.r = mk(1); swC.l = mk(-1);
  }
  const g = new THREE.Group();
  const body = bakeColored('sign', () => { const t = new THREE.Group(), f = new THREE.Mesh(swC.foot, swC.footm), p = new THREE.Mesh(swC.pole, swC.polem); f.position.y = .05; p.position.y = .5; t.add(f, p); return t; });
  const pl = new THREE.Mesh(swC.plate, d > 0 ? swC.r : swC.l); pl.position.y = 1.08;
  g.add(body, pl); g.traverse(o => { o.userData.keepGeo = true; o.renderOrder = 4; }); g.userData.keepGeo = true;
  return g;
}
// Un ítem anula la deriva de un medio: flechas apagadas y tachadas con una línea roja por fila
export function driftOff(kinds) {
  const W = E?.worlds.sanct; if (!W?.driftM) return;
  const dim = {}, strip = new THREE.Mesh(new THREE.PlaneGeometry(W.cols * .96, .09), new THREE.MeshBasicMaterial({ color: '#D33A2C', transparent: true, opacity: .8, depthWrite: false })), rows = new Set();
  W.driftM.forEach((m, key) => {
    const y = +key.split(',')[1], kind = W.opts.zone?.[y]; if (!kinds.includes(kind)) return;
    const k = (m.material === driftTex(kind).r ? 'r' : 'l') + kind;
    m.userData.dim = true; m.material = dim[k] ||= new THREE.MeshBasicMaterial({ map: (() => { const tx = m.material.map.clone(); tx.needsUpdate = true; return tx; })(), transparent: true, opacity: .2, color: '#8a8a8a', depthWrite: false });
    if (!rows.has(y)) { rows.add(y); const l = strip.clone(); l.rotation.x = -Math.PI / 2; l.rotation.z = .12; l.renderOrder = 5; l.userData.keepGeo = true; l.position.set(0, (kind === 'sky' ? DRIFT_SKY_Y : W.tY(2, y)) + .08, y - (W.rows - 1) / 2); W.island ? W.island.add(l) : W.fx.add(l); }
  });
}
// Brújula: anillo rojo bajo las monedas señuelo
export function markDecoys(ids) {
  const W = E?.worlds.sanct; if (!W) return;
  const geo = new THREE.RingGeometry(.3, .44, 20), mat = new THREE.MeshBasicMaterial({ color: '#E8452C', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide });
  ids.forEach(id => { const o = W.items.get(id); if (!o) return; const r = new THREE.Mesh(geo, mat); r.rotation.x = -Math.PI / 2; r.position.y = .12; r.renderOrder = 9; r.userData.keepGeo = true; o.group.add(r); });
}
// Deriva: estela de papel + el tile aparece en el carril donde lo pusiste y se desliza (200 ms) al carril final; el tile real espera oculto
export function driftSwoosh(x, y, dir) {
  const W = E?.worlds.sanct; if (!W?.tY) return;
  const kind = W.opts.zone?.[y] || 'sea', key = (x + dir) + ',' + y, top = W.tops.get(key);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: driftTex(kind)[dir > 0 ? 'r' : 'l'].map, transparent: true, opacity: 1, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 7; W.fx.add(m);
  const fin = kind === 'sky' ? W.floats?.get(key) : kind === 'rail' ? top?.userData.rail : top;
  if (fin) {
    const g = new THREE.Mesh(fin.geometry, fin.material); g.renderOrder = 6; g.rotation.copy(fin.rotation); g.scale.copy(fin.scale); W.fx.add(g);
    const sx = fin.position.x - dir, t1 = performance.now(); fin.visible = false; if (W.tb) W.tb.dirty = true;
    const sl = () => { const k = Math.min(1, (performance.now() - t1) / 200); g.position.set(sx + dir * (1 - Math.pow(1 - k, 2)), fin.position.y + .02, fin.position.z); if (k >= 1) { fin.visible = true; if (W.tb) W.tb.dirty = true; W.fx.remove(g); return; } requestAnimationFrame(sl); };
    sl();
  }
  const ox = (W.cols - 1) / 2, z = y - (W.rows - 1) / 2, yy = (kind === 'sky' ? DRIFT_SKY_Y : W.tY(x + dir, y)) + .09, t0 = performance.now();
  const step = () => { const k = (performance.now() - t0) / 520; if (k >= 1) { W.fx.remove(m); m.geometry.dispose(); m.material.dispose(); return; } m.position.set(x + dir * (1 - Math.pow(1 - k, 2)) - ox, yy + k * .1, z); m.material.opacity = 1 - k * k; requestAnimationFrame(step); }; step();
}
export function updateRunnerTile(x, y, tile) {
  const W = E?.worlds.sanct; if (!W?.opts?.runner) return;
  W.opts.tiles ||= {}; W.opts.tiles[x + ',' + y] = tile;
  const top = W.tops.get(x + ',' + y); if (!top) return;
  if (tile.float) { // tile flotante (cielo): se suma por encima sin tocar el suelo
    W.floats ||= new Map(); if (W.floats.has(x + ',' + y)) return;
    const m = new THREE.Mesh(runnerGeo.float ||= new THREE.BoxGeometry(.97, .1, .97), gMat(GROUND_C[tile.g] || GROUND_C.sky));
    m.position.set(top.position.x, tile.h * LV - .05, top.position.z); m.castShadow = m.receiveShadow = true; m.userData.keepGeo = true;
    W.island.add(m); W.floats.set(x + ',' + y, m); W.rowB?.get(y)?.push(m); tileBatchAdd(W, m); return;
  }
  if (tile.g === 'rail') { // vía pintada: el dibujo sigue la entrada y la salida del tile (recta, curva o diagonal)
    const mat = railMaterial(tile.in || 'S', tile.out === null ? null : tile.out || 'N', tile.br);
    if (!top.userData.rail) { const m = new THREE.Mesh(runnerGeo.rail ||= new THREE.PlaneGeometry(1, 1), mat); m.rotation.x = -Math.PI / 2; m.position.set(top.position.x, W.tY(x, y) + .012, top.position.z); m.receiveShadow = true; m.userData.keepGeo = true; W.island.add(m); W.rowB?.get(y)?.push(m); top.userData.rail = m; }
    else top.userData.rail.material = mat;
    top.userData.rail.scale.setScalar(mat.userData.big ? 2 : 1);
    return;
  }
  const tm = W.driftM?.get(x + ',' + y); if (tm && tile.g === 'water') tm.position.y = W.tY(x, y) + .03;
  top.material = tile.g === 'water' ? waterMat() : gMat(GROUND_C[tile.g] || GROUND_C.grass);
  top.position.y = W.tY(x, y) - SLAB / 2;
  top.material.needsUpdate = true; if (W.tb) W.tb.dirty = true;
  if (tile.g === 'water') W.waters.push([top.position.x, W.tY(x, y), top.position.z]);
}
// Nueva ronda / nuevo destino sin recargar la página: vacía el mundo de la partida (objetos, isla, horizonte, lotes, clima) y libera su memoria de GPU.
// Se conservan el renderer, el cielo de papel y las texturas cacheadas (láminas, horizontes): si se vuelven a usar, se suben de nuevo.
export function resetRunnerWorld() {
  const W = E?.worlds.sanct; if (!W) return;
  const geo = n => { if (n.geometry && !n.userData.keepGeo) n.geometry.dispose(); };
  W.items.forEach(o => {
    o.group.traverse(n => { geo(n); if (o.mon && n === o.sprite) { n.material?.dispose(); n.customDepthMaterial?.dispose(); } });
    W.world.remove(o.group);
  });
  W.items.clear();
  if (W.look) { // horizonte del destino: mallas, materiales y texturas propias (las de papel quedan en caché y se vuelven a subir si hacen falta)
    const shared = new Set([glowMat(), poolMat()]);
    W.look.traverse(n => { geo(n); const m = n.material; if (!m || shared.has(m)) return; m.map?.dispose(); if (m.emissiveMap && m.emissiveMap !== m.map) m.emissiveMap.dispose(); m.dispose(); });
    W.scene.remove(W.look); W.look = null;
  }
  W.scene.fog = null;
  W.tb?.meshes.forEach(im => { im.parent?.remove(im); im.dispose(); }); W.tb = null;
  W.sbG?.forEach(g => { g.im.parent?.remove(g.im); g.im.geometry.dispose(); g.im.material.dispose(); g.im.dispose(); }); W.sbG = null;
  W.island.traverse(n => { if (n.userData.dim) { n.material.map?.dispose(); n.material.dispose(); } }); // flechas apagadas por un ítem (materiales propios)
  W.floats = new Map(); W.driftM = new Map(); W.rowB = W.rowItems = null; W.waters = [];
  W.cam = null; W.focus = null; W.sig = ''; // la cámara arranca en su lugar (sin barrido desde la partida anterior) y la isla se rehace
  Object.assign(GROUND_C, GROUND_DEF); freezeMovers(false); setWeather(null);
}
export function mountScene(host, opts) {
  if (!webgl()) return false;
  engine(); const W = sanctuary(); W.opts = opts;
  host.classList.add('paper'); host.classList.toggle('grain', paper.grainOn()); host.style.setProperty('--grain', `url(${paper.grainCSS})`);
  W.paintMode = !!(opts.tool && opts.paints);
  const sig = `${opts.cols}x${opts.rows}|${JSON.stringify(opts.tiles || {})}|${opts.items.filter(d => d.kind === 'obj').map(d => `${d.x},${d.y},${d.w},${d.h}`).join(';')}`;
  if (sig !== W.sig) { W.sig = sig; buildIsland(W, opts.cols, opts.rows, opts.tiles || {}, opts.items); }
  W.focus = opts.focus || null;
  const seen = new Set();
  opts.items.forEach(d => {
    seen.add(d.id); let o = W.items.get(d.id);
    if (!o) { o = { group: new THREE.Group(), key: '', wander: { x: 0, z: 0, tx: 0, tz: 0, next: 0 } }; W.world.add(o.group); W.items.set(d.id, o); }
    updateItem(W, o, d, opts.OBJS);
  });
  [...W.items.keys()].forEach(id => { if (!seen.has(id)) { W.world.remove(W.items.get(id).group); W.items.delete(id); } });
  drawEditor(W);
  if (opts.runner) { runnerIndex(W); setDprCap(1.5); }
  attach(host, W);
  return true;
}
function drawEditor(W) {
  W.ov.traverse(n => { if (n !== W.ov) { if (n.geometry && !n.userData.keepGeo) n.geometry.dispose(); n.material?.dispose?.(); } }); // la grilla se rehace en cada montaje: sin esto quedaban geometrías huérfanas en la GPU
  W.ov.clear();
  const { mode, valid, items } = W.opts; if (mode === 'play') return;
  const ox = (W.cols - 1) / 2, oz = (W.rows - 1) / 2, sq = new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]].map(([a, b]) => new THREE.Vector3(a, 0, b)));
  if (W.opts.runner) { // runner: unión sutil entre casillas (como en Paper Voyager), un solo objeto por fila
    const lmR = new THREE.LineBasicMaterial({ color: '#3B2F26', transparent: true, opacity: .16 });
    // Grilla sutil: una línea por bloque de 4 filas (antes una por fila = ~40 órdenes de dibujo); el bloque entra con su fila más cercana
    const GR = 4;
    for (let y0 = 0; y0 < W.rows; y0 += GR) {
      const pts = [], y1 = Math.min(W.rows, y0 + GR);
      for (let y = y0; y < y1; y++) for (let x = 0; x < W.cols; x++) { const h = W.tY(x, y) + .03, a = x - ox - .5, b = x - ox + .5, c = y - oz - .5, d = y - oz + .5; pts.push(a, h, c, b, h, c, b, h, c, b, h, d, b, h, d, a, h, d, a, h, d, a, h, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const l = new THREE.LineSegments(g, lmR); l.userData.row = y1 - 1; W.ov.add(l);
    }
    return;
  }
  const lm = new THREE.LineBasicMaterial({ color: '#FFFDF6', transparent: true, opacity: .85 });
  for (let y = 0; y < W.rows; y++) for (let x = 0; x < W.cols; x++) { const l = new THREE.Line(sq, lm); l.position.set(x - ox, W.tY(x, y) + .03, y - oz); W.ov.add(l); }
  const quad = (x, y, col, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.92, .92), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x - ox, W.tY(x, y) + .04, y - oz); W.ov.add(m); };
  if (mode === 'build') items.forEach(d => { const sel = d.id === W.opts.selected; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) quad(d.x + i, d.y + j, sel ? '#F2B544' : '#FFFFFF', sel ? .7 : .14); });
  (valid || []).forEach(([x, y]) => quad(x, y, mode === 'placing' ? '#FFFFFF' : '#5DB84F', .42));
  // Seleccionado: huella dorada con borde punteado blanco
  const sd = items.find(d => d.id === W.opts.selected);
  if (sd) {
    const y0 = Math.max(...Array.from({ length: sd.w * sd.h }, (_, i) => W.tY(sd.x + i % sd.w, sd.y + (i / sd.w | 0)))) + .05;
    const x0 = sd.x - .5 - ox + .04, z0 = sd.y - .5 - oz + .04, x1 = sd.x + sd.w - .5 - ox - .04, z1 = sd.y + sd.h - .5 - oz - .04;
    const g = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([a, b]) => new THREE.Vector3(a, y0, b)));
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#FFFDF6', dashSize: .14, gapSize: .09, depthTest: false })); l.computeLineDistances(); l.renderOrder = 6; W.ov.add(l);
  }
  // Vista previa de una compra: el objeto translúcido sobre su casilla verde
  const pv = W.opts.preview;
  if (pv) {
    for (let j = 0; j < pv.h; j++) for (let i = 0; i < pv.w; i++) { quad(pv.x + i, pv.y + j, '#5DB84F', .75); const q = W.ov.children.at(-1); q.material.depthTest = false; q.renderOrder = 6; }
    const def = W.opts.OBJS?.[pv.t] || {}, id = def.art || 'roca';
    if (!def.flat) {
      const art = paper.art(id), w = pv.t === 'bridge' ? 2 * art.width / (art.width - 42) : (ART_W[id] || .9) * Math.max(pv.w, 1);
      const m = paperProp(id, w, false); m.material = m.material.clone(); m.material.transparent = true; m.material.alphaToCoverage = false; m.material.alphaTest = .04; m.material.opacity = .8; m.material.depthTest = false; m.renderOrder = 7;
      const [cx, cy, cz] = toWorld(W, { x: pv.x, y: pv.y, w: pv.w, h: pv.h }); m.position.set(cx, cy + .02, cz); m.userData.preview = 1; W.ov.add(m); W.pvMesh = m;
    }
  } else W.pvMesh = null;
}
