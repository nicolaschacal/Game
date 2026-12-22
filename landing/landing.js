// Landing de Paper Voyager. Sin dependencias: idiomas, pista, mapa, pasaportes, mochila y tarjeta de embarque.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const json = async u => (await fetch(u)).json();

// ── Idiomas: inglés por defecto; ?lang=xx o la elección guardada (misma clave que el juego, así el juego abre en ese idioma) ──
const LANGS = [['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ja', '日本語'], ['ko', '한국어']];
const KEY = 'pv.lang', codes = LANGS.map(l => l[0]);
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
const q = new URLSearchParams(location.search).get('lang');
let lang = codes.includes(q) ? q : codes.includes(saved) ? saved : 'en', T = {}, D = null;
const sel = $('#lang');
sel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}"${c === lang ? ' selected' : ''}>${n}</option>`).join('');
async function apply(code) {
  const [t, d] = await Promise.all([json(`i18n/${code}.json`), json(`datos/${code}.json`)]);
  if (code !== sel.value) return; // cambió de idioma mientras cargaba
  lang = code; T = t; D = d;
  document.documentElement.lang = code;
  $$('[data-t]').forEach(e => { const v = T[e.dataset.t]; if (v != null) e.textContent = v; });
  $$('[data-ta]').forEach(e => e.setAttribute('aria-label', T[e.dataset.ta]));
  $$('[data-play]').forEach(e => { e.href = 'https://play.google.com/store/apps/details?id=com.nicolaschacal.papervoyager&hl=' + code; });
  document.title = T.title; $('meta[name=description]').content = T.desc;
  pintar();
}
sel.addEventListener('change', () => { try { localStorage.setItem(KEY, JSON.stringify(sel.value)); } catch {} apply(sel.value); });

// ── Portada: tocar el globo lo hace subir y volver ──
$('#vuelo button').addEventListener('click', () => { const v = $('#vuelo'); v.classList.remove('otra'); void v.offsetWidth; v.style.animationDelay = '0s'; v.classList.add('otra'); });

// ── Teléfonos: cada pieza muestra su pantalla real ──
function pantalla(tel, clave, v) { $$('img', tel).forEach(i => { const si = i.dataset[clave] === v; if (si && i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } i.classList.toggle('on', si); }); }
function elegir(caja, clave, v) { $$('button', caja).forEach(b => b.setAttribute('aria-pressed', b.dataset[clave] === v)); }
const MEDIO = { tierra: 'm1.p', mar: 'm2.p', cielo: 'm3.p' };
$('#piezas').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const m = b.dataset.m; elegir($('#piezas'), 'm', m); pantalla($('#telJuego'), 'm', m); const p = $('#dice'); p.dataset.t = MEDIO[m]; p.textContent = T[MEDIO[m]]; });
$('#mesa').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; elegir($('#mesa'), 'p', b.dataset.p); pantalla($('#telMochila'), 'p', b.dataset.p); });

// ── Viajeros ──
const V = { nilo: ['eu', 18], mora: ['am', 41], sipho: ['af', 60], minji: ['as', 2], tuk: ['eu', 30], layla: ['as', 70], cal: ['am', 62], anaya: ['as', 71] }; // región del pasaporte y ciudad de origen
const NOMBRE = k => k[0].toUpperCase() + k.slice(1);
let M = null, quien = 'nilo', ciudad = 18, destino = 45;
$('#fila').innerHTML = Object.keys(V).map(k => `<button type="button" class="vj" data-v="${k}" aria-pressed="${k === quien}"><img src="img/viajeros/${k}-base.webp" alt="" width="170" height="170" loading="lazy"><span>${NOMBRE(k)}</span></button>`).join('');
function libreta(gesto) {
  if (!M || !D) return;
  const L = $('#libreta'), [r, casa] = V[quien], [c, dk] = M.regiones[r], n = NOMBRE(quien);
  L.style.setProperty('--rc', c); L.style.setProperty('--rd', dk);
  const im = $('.retrato i img'), src = `img/viajeros/${quien}.webp`; if (im.getAttribute('src') !== src) im.src = src;
  $('.liston', L).textContent = n; $('.pag.i small', L).textContent = T['home.' + quien];
  $('.frase', L).textContent = '«' + T['quote.' + quien] + '»';
  $$('[data-d]', L).forEach(e => { const k = e.dataset.d; e.textContent = D.t[k]; if (k !== 'trajes') e.nextElementSibling.textContent = D[k][quien]; });
  const t = M.viajeros[quien];
  $('.trajes', L).innerHTML = ['base', ...t.trajes].map(s => `<div class="traje${s === t.secreto ? ' sec' : ''}"><img src="img/viajeros/${quien}-${s}.webp" alt="" width="170" height="170" loading="lazy"></div>`).join('');
  $('.mrz', L).innerHTML = ('P&lt;PV&lt;' + n.toUpperCase() + '&lt;&lt;' + EN[casa] + '&lt;'.repeat(60));
  if (gesto) { for (const [e, k] of [[$('.retrato'), 'hola'], [L, 'golpe']]) { e.classList.remove(k); void e.offsetWidth; e.classList.add(k); } }
}
const EN = { 18: 'BERLIN', 41: 'BUENOS&lt;AIRES', 60: 'CAPE&lt;TOWN', 2: 'SEOUL', 30: 'REYKJAVIK', 70: 'AMMAN', 62: 'SAN&lt;FRANCISCO', 71: 'JAIPUR' };
$('#fila').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; quien = b.dataset.v; elegir($('#fila'), 'v', quien); libreta(true); foto(); pase(); });

// ── Tarjeta de embarque: quién viaja y adónde, según lo que se eligió arriba ──
function pase() {
  if (!D) return; const casa = V[quien][1], P = $('#pase'), a = destino === casa ? (casa === 45 ? 18 : 45) : destino;
  $('[data-b=de]', P).textContent = D.lugar[casa][0]; $('[data-b=a]', P).textContent = D.lugar[a][0]; $('[data-b=quien]', P).textContent = NOMBRE(quien); $('[data-b=cara]', P).src = `img/viajeros/${quien}-busto.webp`;
  $('[data-b=dia]', P).textContent = new Date().toLocaleDateString(lang, { day: 'numeric', month: 'short' });
}

// ── Mapa del mundo: el contorno y los puntos del juego. Da la vuelta al deslizar; los pasaportes acercan su región ──
const mar = $('#mar'), W = 1300, H = 590, cam = { x: 640, y: 270, z: 1, m: 0 }; // m: 0 = puntos separados del juego (de lejos), 1 = ubicación real (de cerca)
let pins = [], aqui, tierra, region = null, vw = 0, vh = 0, anim = 0, enM = null, vuela = false;
const cerca = d => d - W * Math.round(d / W); // diferencia más corta dando la vuelta
const movil = () => vw < 821;
const zMundo = () => Math.max(vw / W, vh / 500);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function limitar() { cam.x = ((cam.x % W) + W) % W; const m = vh / 2 / cam.z; cam.y = Math.max(m - 34, Math.min(H - 10 - m, cam.y)); if (m * 2 > H - 10 + 34) cam.y = 280; }
const sitio = (p, m) => ({ x: p.w[0] + (p.c[0] - p.w[0]) * m, y: p.w[1] + (p.c[1] - p.w[1]) * m });
function dibujar() {
  for (const p of pins) Object.assign(p, sitio(p, cam.m));
  if (!vuela) enM = { x: pins[ciudad].x, y: pins[ciudad].y };
  const x0 = cam.x - vw / 2 / cam.z, y0 = cam.y - vh / 2 / cam.z;
  tierra.setAttribute('viewBox', `${x0.toFixed(2)} ${y0.toFixed(2)} ${(vw / cam.z).toFixed(2)} ${(vh / cam.z).toFixed(2)}`);
  for (const p of pins) p.el.style.transform = `translate(${(cerca(p.x - cam.x) * cam.z + vw / 2).toFixed(1)}px,${((p.y - cam.y) * cam.z + vh / 2).toFixed(1)}px)`;
  if (enM) aqui.style.transform = `translate(${(cerca(enM.x - cam.x) * cam.z + vw / 2).toFixed(1)}px,${((enM.y - cam.y) * cam.z + vh / 2).toFixed(1)}px)`;
}
function cuadroDe(r) { // encuadre de una región (Oceanía cruza la línea de fecha)
  const P = pins.filter(p => p.r === r), xs = P.map(p => p.real[0]).sort((a, b) => a - b); let g = -1, k = 0;
  xs.forEach((x, i) => { const s = i ? x - xs[i - 1] : x + W - xs[xs.length - 1]; if (s > g) { g = s; k = i; } });
  const x0 = xs[k], x1 = x0 + W - g, ys = P.map(p => p.real[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const der = movil() ? 34 : 370, izq = movil() ? 34 : 80, z = Math.min((vw - der - izq) / Math.max(60, x1 - x0), (vh - (movil() ? 150 : 130)) / Math.max(50, y1 - y0), 5.2);
  // las ciudades pegadas (Pisa y Venecia, Krabi y Phi Phi) se separan lo justo para poder tocarlas
  const sep = (movil() ? 21 : 32) / Math.max(z, zMundo()); P.forEach(p => { p.c = [...p.real]; });
  for (let n = 0; n < 80; n++) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i].c, b = P[j].c, dx = b[0] - a[0] || .1, dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d >= sep) continue;
    const e = (sep - d) / 2 / d; a[0] -= dx * e; a[1] -= dy * e; b[0] += dx * e; b[1] += dy * e;
  }
  return { m: 1, x: (x0 + x1) / 2 + (der - izq) / 2 / z, y: (y0 + y1) / 2 + (movil() ? 14 / z : -8 / z), z: Math.max(z, zMundo()) };
}
const mundoC = () => ({ m: 0, x: movil() ? 640 : 690, y: 250, z: zMundo() });
// Mueve la cámara y/o el globo juntos
function volar(meta, ruta, fin) {
  cancelAnimationFrame(anim); const a = { ...cam }, dx = cerca(meta.x - a.x), lz = Math.log(meta.z / a.z), t0 = performance.now(), ms = quieto ? 1 : ruta ? 1150 : 800;
  mar.classList.add('mueve'); vuela = !!ruta;
  const paso = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = ease(k);
    cam.z = a.z * Math.exp(lz * e); cam.m = a.m + (meta.m - a.m) * e; cam.x = a.x + dx * e; cam.y = a.y + (meta.y - a.y) * e; limitar();
    if (ruta) { const u = 1 - e; enM = { x: u * u * ruta.a[0] + 2 * u * e * ruta.m[0] + e * e * ruta.b[0], y: u * u * ruta.a[1] + 2 * u * e * ruta.m[1] + e * e * ruta.b[1] }; }
    dibujar();
    if (k < 1) anim = requestAnimationFrame(paso); else { mar.classList.remove('mueve'); vuela = false; fin?.(); }
  };
  anim = requestAnimationFrame(paso);
}
function verRegion(r) {
  region = r; mar.classList.toggle('cerca', !!r); $('#mundo').hidden = !r;
  $$('#pasaportes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r));
}
function irA(i) {
  if (i === ciudad || !D) return; const A = pins[ciudad], B = pins[i];
  let meta = { ...cam }; if (region && B.r !== region) { verRegion(B.r); meta = cuadroDe(B.r); }
  const a = enM, b = sitio(B, meta.m), bx = a.x + cerca(b.x - a.x), alto = Math.min(60, Math.abs(bx - a.x) * .35 + 8);
  if (B.r === region || !region) { const sx = cerca(b.x - meta.x) * meta.z, tope = vw / 2 - 50, der = movil() ? 50 : 370; if (sx > vw / 2 - der) meta.x += (sx - vw / 2 + der) / meta.z; else if (sx < -tope) meta.x += (sx + tope) / meta.z; }
  const ruta = { a: [a.x, a.y], m: [(a.x + bx) / 2, (a.y + b.y) / 2 - alto], b: [bx, b.y] };
  A.el.classList.remove('cur'); A.el.classList.add('ido'); pins.forEach(p => p.el.classList.remove('cerquita'));
  $('.ruta', tierra).setAttribute('d', [-W, 0, W].map(o => `M${ruta.a[0] + o} ${ruta.a[1]} Q${ruta.m[0] + o} ${ruta.m[1]} ${ruta.b[0] + o} ${ruta.b[1]}`).join(''));
  $('#guia').classList.add('fuera'); ciudad = destino = i; new Image().src = `img/ciudades/${i}.webp`;
  volar(meta, ruta, () => { B.el.classList.add('cur'); dibujar(); foto(true); pase(); });
}
function foto(nueva) {
  if (!M || !D) return; const S = $('#selfie'), r = M.reg[ciudad], [c, dk] = M.regiones[r], [l, p] = D.lugar[ciudad];
  S.style.setProperty('--rc', c); S.style.setProperty('--rd', dk); $('.c', S).src = `img/ciudades/${ciudad}.webp`; $('.v', S).src = `img/viajeros/${quien}-busto.webp`;
  $('h3', S).textContent = l; $('p', S).textContent = p; $('.sello', S).textContent = ciudad + 1;
  if (nueva && !quieto) { S.classList.remove('nueva'); void S.offsetWidth; S.classList.add('nueva'); }
}
async function armarMapa() {
  const [m, svg] = await Promise.all([json('datos/mundo.json'), fetch('img/mapa.svg').then(r => r.text())]);
  M = m; vw = mar.clientWidth; vh = mar.clientHeight;
  const d = svg.match(/ d="([^"]+)"/)[1];
  mar.insertAdjacentHTML('afterbegin', `<svg class="tierra" aria-hidden="true" preserveAspectRatio="none"><defs><path id="mt" d="${d}"/><g id="mg"><use href="#mt" y="2.6" fill="#3F7793" opacity=".5" class="so"/><use href="#mt" y="1.2" fill="#CDBB94" class="so"/><use href="#mt" fill="#F8EFD9"/></g></defs><use href="#mg" x="${-W}"/><use href="#mg"/><use href="#mg" x="${W}"/><path class="ruta" fill="none" stroke="#8E2414" stroke-width="3" stroke-dasharray="8 7" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`
    + M.pts.map((p, i) => `<button type="button" class="pin" data-i="${i}" style="--rc:${M.regiones[M.reg[i]][0]}"><i></i><span></span></button>`).join('') + '<div class="aqui"><img src="img/cosas/globo.webp" alt="" width="260" height="260"></div>');
  tierra = $('.tierra', mar); aqui = $('.aqui', mar);
  pins = $$('.pin', mar).map((el, i) => ({ el, w: M.pts[i], real: M.real[i], c: M.real[i], r: M.reg[i] }));
  $('#pasaportes').innerHTML = Object.keys(M.regiones).map((r, k) => `<button type="button" class="pas" data-r="${r}" aria-pressed="false" style="--rc:${M.regiones[r][1]};--r:${[-4, 2, -2, 3, 5][k]}deg"><span></span><img src="img/cosas/pasaporte-${r}.webp" alt="" width="220" height="295" loading="lazy"></button>`).join('');
  pins[ciudad].el.classList.add('cur');
  Object.assign(cam, mundoC()); limitar(); dibujar();
  $('#pasaportes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const r = b.dataset.r === region ? null : b.dataset.r; verRegion(r); volar(r ? cuadroDe(r) : mundoC()); });
  $('#mundo').addEventListener('click', () => { verRegion(null); volar(mundoC()); });
  // arrastrar mueve el mapa (en el teléfono, hacia los lados: hacia arriba y abajo sigue bajando la página); tocar elige la ciudad más cercana
  let dr = null, pend = 0;
  const cerquita = e => { const R = mar.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top; let mejor = null, dm = movil() ? 34 : 24; for (const p of pins) { const dd = Math.hypot(cerca(p.x - cam.x) * cam.z + vw / 2 - x, (p.y - cam.y) * cam.z + vh / 2 - y); if (dd < dm) { dm = dd; mejor = p; } } return mejor; };
  mar.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.mundo')) return; dr = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, m: 0 }; });
  mar.addEventListener('pointermove', e => {
    if (!dr) { if (e.pointerType === 'mouse' && !mar.classList.contains('mueve')) { const p = cerquita(e); pins.forEach(o => o.el.classList.toggle('cerquita', o === p)); mar.style.cursor = p ? 'pointer' : ''; } return; }
    const dx = e.clientX - dr.x, dy = e.clientY - dr.y; if (!dr.m && Math.hypot(dx, dy) > 6) { dr.m = 1; cancelAnimationFrame(anim); if (vuela) { vuela = false; pins[ciudad].el.classList.add('cur'); foto(); pase(); } if (region) cam.m = 1; else cam.m = 0; mar.setPointerCapture(e.pointerId); mar.classList.add('agarrado', 'mueve'); dr.cx = cam.x; dr.cy = cam.y; }
    if (dr.m) { cam.x = dr.cx - dx / cam.z; cam.y = dr.cy - dy / cam.z; limitar(); if (!pend) pend = requestAnimationFrame(() => { pend = 0; dibujar(); }); }
  });
  const soltar = e => { if (!dr) return; const m = dr.m; dr = null; mar.classList.remove('agarrado'); if (m) { mar.classList.remove('mueve'); return; } if (e.type === 'pointerup') { const p = cerquita(e); if (p) irA(pins.indexOf(p)); } };
  mar.addEventListener('pointerup', soltar); mar.addEventListener('pointercancel', soltar); mar.addEventListener('pointerleave', () => pins.forEach(o => o.el.classList.remove('cerquita')));
  mar.addEventListener('click', e => { const b = e.target.closest('.pin'); if (b && e.detail === 0) irA(+b.dataset.i); }); // teclado
  mar.addEventListener('focusin', e => { const b = e.target.closest('.pin'); if (b && b.matches(':focus-visible')) { mar.scrollLeft = mar.scrollTop = 0; Object.assign(cam, { x: pins[+b.dataset.i].x, y: pins[+b.dataset.i].y }); limitar(); dibujar(); } });
  new ResizeObserver(() => { const w = mar.clientWidth, h = mar.clientHeight; if (w === vw && h === vh) return; vw = w; vh = h; Object.assign(cam, region ? cuadroDe(region) : mundoC()); limitar(); dibujar(); }).observe(mar);
}
function pintar() {
  if (!D || !M) return;
  pins.forEach((p, i) => { $('span', p.el).textContent = D.lugar[i][0]; p.el.setAttribute('aria-label', D.lugar[i].join(', ')); });
  $$('#pasaportes button').forEach(b => { $('span', b).textContent = D.region[b.dataset.r]; });
  libreta(); foto(); pase();
}
await Promise.all([apply(lang), armarMapa()]);
pintar();
