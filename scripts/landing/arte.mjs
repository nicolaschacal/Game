// Arte de la landing: sale TODO del arte real del juego (viajeros, monumentos, pasaportes, capturas) y se guarda en landing/img y landing/datos.
// Uso: node scripts/landing/arte.mjs   (necesita sharp; se corre a mano cuando cambia el arte o los textos del juego, no en el build)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = RAIZ + '/landing';
const sharp = createRequire(process.env.SHARP_DESDE || import.meta.url)('sharp');
// El juego se importa en node con un navegador mínimo de mentira (sólo para leer sus datos)
globalThis.location = { search: '', reload() {} };
globalThis.localStorage = { getItem: k => k === 'pv.lang' ? '"es"' : null, setItem() {}, removeItem() {} };
const nada = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : /^(width|height)$/.test(String(k)) ? 160 : k === 'toDataURL' ? () => '' : /ImageData$/.test(String(k)) ? () => ({ data: new Uint8ClampedArray(160 * 160 * 4) }) : nada(), set: () => true, apply: () => nada() });
globalThis.document = { createElement: nada, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, documentElement: {}, head: { appendChild() {}, append() {} }, body: {}, addEventListener() {} };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(String(u)), 'utf8')) });
const J = f => import(pathToFileURL(RAIZ + '/paper-voyager/' + f).href);
const [{ DESTINOS }, V, R, E, { NILO2 }] = await Promise.all([J('destinos.js'), J('viaje.js'), J('runner-art.js'), J('elenco.js'), J('nilo-v2.js')]);
const { artFor } = R;

const xml = s => (s.includes('xmlns=') ? s : s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
const svg = (s, w, h = w) => sharp(Buffer.from(xml(s).replace('<svg', `<svg width="${w}" height="${h}"`)), { density: 72 });
// Grano de cartulina horneado: el mismo criterio que el juego (sólo donde hay dibujo, sin filtros vivos en la página)
let sem = 7; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
async function grano(img, amp = 15) {
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) { if (!data[i + 3]) continue; const n = (azar() - .5) * amp; for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, data[i + k] + n)); }
  return sharp(data, { raw: info });
}
const guardar = async (img, f, q = 78) => { const b = await img.webp({ quality: q, alphaQuality: 80, effort: 6 }).toBuffer(); writeFileSync(OUT + '/img/' + f, b); return b.length; };
const dir = d => { rmSync(OUT + '/img/' + d, { recursive: true, force: true }); mkdirSync(OUT + '/img/' + d, { recursive: true }); };
const CREMA = '#FFF4DC';
let tot = 0;

// ── 1. Portada: las mismas piezas ya horneadas de la bienvenida del juego, a la medida de la web ──
dir('intro');
for (const [f, w, q] of [['sol', 260, 70], ['nube', 366, 66], ['c1', 760, 62], ['c2', 1100, 58], ['c3', 1000, 58], ['c4', 960, 58], ['globo', 480, 70], ['canasta', 480, 70], ['logo', 760, 72], ['nilo', 1680, 68]])
  tot += await guardar(sharp(`${RAIZ}/paper-voyager/intro/${f}.webp`).resize({ width: w }), `intro/${f}.webp`, q);
console.log('portada', (tot / 1024).toFixed(0), 'KB');
await guardar(sharp(OUT + '/img/icon.png').resize(96), 'icono.webp', 82);

// ── 2. Viajeros: cuerpo entero (quieto + saludo), sus trajes y el busto de las selfies ──
dir('viajeros'); let b = 0;
const busto = (s, aire = 3) => { const top = +((/data-top="(-?[\d.]+)"/.exec(s) || [])[1] ?? 9) - aire, h = 90 - top, box = `${62 - h / 2} ${top} ${h} ${h}`; return s.replace(/viewBox="[^"]*"/, `viewBox="${box}"`); };
for (const k of R.SKINS) {
  const H = E.heroFor(k.id, 'base');
  // tira: 1 cuadro quieto + 6 de saludo
  const W = 300, L = []; let x = 0;
  for (const f of [H.idle[0], ...H.wave]) { L.push({ input: await svg(f, W).png().toBuffer(), left: x, top: 0 }); x += W; }
  const tira = await sharp({ create: { width: x, height: W, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(L).png().toBuffer();
  b += await guardar(await grano(sharp(tira)), `viajeros/${k.id}.webp`, 74);
  let aire = 3; // el gorro o el pompón nunca quedan cortados arriba
  while (aire < 30 && (await svg(busto(H.idle[0], aire), 220).ensureAlpha().extractChannel(3).extract({ left: 0, top: 0, width: 220, height: 3 }).raw().toBuffer()).some(v => v > 8)) aire += 1.5;
  b += await guardar(await grano(svg(busto(H.idle[0], aire), 220)), `viajeros/${k.id}-busto.webp`, 76);
  for (const sk of ['base', ...k.skins.map(s => s.id)]) b += await guardar(await grano(svg(E.thumbFor(k.id, sk), 170)), `viajeros/${k.id}-${sk}.webp`, 74);
}
console.log('viajeros', (b / 1024).toFixed(0), 'KB');

// ── 3. Fotos de los destinos: la escena de la selfie «Llegada» del álbum, sin viajero (va aparte: es el que elija la visita) ──
dir('ciudades'); let c = 0;
const nest = (s, x, y, z) => s.replace(/<svg[^>]*>/, `<svg viewBox="0 0 120 120" x="${x}" y="${y}" width="${z}" height="${z}" overflow="visible">`);
for (const [i, d] of DESTINOS.entries()) {
  const gy = 47, z = 52, fog = d.look?.fog || '#DDEBF5', hill = d.hillColor || '#8DBF5E', suelo = d.ground || '#A8C98A';
  const s = `<svg viewBox="0 0 68 68"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FD0F0"/><stop offset="1" stop-color="${fog}"/></linearGradient></defs><rect width="68" height="68" fill="url(#c)"/>`
    + `<circle cx="56" cy="14" r="10" fill="#FFF1B8" opacity=".6"/><circle cx="56" cy="14" r="5.5" fill="#FFD45E"/><g fill="#fff" opacity=".92"><path d="M4 16 q2-5 7-3 q3-4 8 0 q5 0 4 4Z"/><path d="M30 8 q2-4 6-2 q3-3 6 0 q4 0 3 3Z"/></g>`
    + `<path d="M-4 ${gy} Q8 ${gy - 12} 24 ${gy - 5} T52 ${gy - 6} T74 ${gy - 2} V${gy + 4} H-4Z" fill="${hill}" opacity=".85"/>` + nest(d.art, 42 - z / 2, gy - z * 110 / 120, z)
    + `<rect x="-2" y="${gy}" width="72" height="${70 - gy}" fill="${suelo}"/><path d="M-2 ${gy} Q34 ${gy - 3} 70 ${gy}" stroke="${hill}" stroke-width="2" fill="none"/></svg>`;
  c += await guardar(await grano(svg(s, 440).flatten({ background: '#fff' }), 13), `ciudades/${i}.webp`, 66);
}
console.log('ciudades', DESTINOS.length, (c / 1024).toFixed(0), 'KB (se piden de a una)');

// ── 4. Objetos sueltos del juego ──
dir('cosas'); let o = 0;
const nilo = artFor('nilo', 'base');
const cosas = { globo: nilo.BALLOON?.idle?.[0] || R.BALLOON.idle[0], barco: nilo.BOAT?.idle?.[0] || R.BOAT.idle[0], tren: nilo.TRAIN?.idle?.[0] || R.TRAIN.idle[0], corre: E.heroFor('nilo', 'base').run[1], aeropuerto: R.AIRPORT, avion: R.JET, moneda: R.COIN, camara: R.GEM, roca: R.ROCK, cofre: R.CHEST, brujula: R.COMPASS, tiburon: R.FIN, nubes: R.CLOUD, pico: R.PEAK };
for (const [k, s] of Object.entries(cosas)) o += await guardar(await grano(svg(s, k === 'aeropuerto' || k === 'avion' ? 420 : 260)), `cosas/${k}.webp`, 76);
const plano = (x, y, k) => R.PLANE.replace(/([-\d.]+)\s+([-\d.]+)/g, (_, a, d) => `${(+a * k + x).toFixed(2)} ${(+d * k + y).toFixed(2)}`);
const pasaporte = r => { const P = V.REGIONS[r]; // passportSVG de album.js, sin letras (el nombre va en el idioma de la página)
  return `<svg viewBox="0 0 100 134"><rect x="5" y="5" width="90" height="124" rx="6" fill="${CREMA}" stroke="${CREMA}" stroke-width="7" stroke-linejoin="round"/><rect x="5" y="5" width="90" height="124" rx="6" fill="${P.color}"/><rect x="5" y="5" width="11" height="124" rx="5" fill="${P.dark}"/><path d="M5 117 Q5 129 17 129 H83 Q95 129 95 117 V111 Q50 120 5 111Z" fill="#000" opacity=".15"/>`
    + `<rect x="22" y="12" width="66" height="110" rx="3" fill="none" stroke="${P.light}" stroke-width="1.2" stroke-dasharray="3 2.4" opacity=".85"/><circle cx="55" cy="58" r="21" fill="none" stroke="${P.light}" stroke-width="2.6"/><ellipse cx="55" cy="58" rx="9" ry="21" fill="none" stroke="${P.light}" stroke-width="1.5"/><path d="M34 58 H76 M38 46 H72 M38 70 H72" stroke="${P.light}" stroke-width="1.4"/><path d="${plano(55, 58, 1.35)}" fill="${CREMA}" stroke="${P.dark}" stroke-width=".8"/><rect x="38" y="102" width="34" height="6" rx="3" fill="#F2B937"/></svg>`; };
for (const r of V.REGION_ORDER) o += await guardar(await grano(svg(pasaporte(r), 220, 295)), `cosas/pasaporte-${r}.webp`, 74);
const album = `<svg viewBox="0 0 120 160"><rect x="6" y="4" width="108" height="152" rx="7" fill="${CREMA}" stroke="${CREMA}" stroke-width="7"/><rect x="6" y="4" width="108" height="152" rx="7" fill="#C79A62"/><rect x="6" y="4" width="14" height="152" rx="7" fill="#A97A44"/><path d="M30 76 l5 .8 M70 84 l6 0 M50 112 l4 -.6 M98 100 l4 .8 M36 134 l6 0 M82 142 l4 0 M62 70 l3 .6 M104 60 l3 0" stroke="#A47C48" stroke-width="1.3" stroke-linecap="round"/><path d="M6 4 H30 L6 28Z M114 156 H90 L114 132Z" fill="#8E6538"/><rect x="96" y="4" width="6" height="152" fill="#3A2F2A" opacity=".85"/><path d="M6 150 Q6 156 13 156 H107 Q114 156 114 150 V144 Q60 152 6 144Z" fill="#000" opacity=".16"/><rect x="28" y="30" width="62" height="40" rx="4" fill="${CREMA}"/><rect x="31" y="33" width="56" height="34" rx="2" fill="none" stroke="#1B1730" stroke-width=".9" opacity=".6"/><path d="${plano(59, 50, 1.1)}" fill="#1B1730"/></svg>`;
o += await guardar(await grano(svg(album, 220, 293)), 'cosas/album.webp', 74);
const diario = (await J('historia.js')).diarySVG('nilo', 4, 0);
o += await guardar(await grano(svg(diario, 220, 280)), 'cosas/diario.webp', 74);
console.log('objetos', (o / 1024).toFixed(0), 'KB');

// ── 5. Mapa: el mismo contorno y los mismos puntos del juego (sin la Antártida, que en la página no se ve) ──
const M = JSON.parse(readFileSync(RAIZ + '/paper-voyager/world-map.json', 'utf8')), ALTO = 590;
const tierra = M.land.split(/(?=M)/).filter(t => { const n = t.match(/-?[\d.]+/g).map(Number), ys = n.filter((_, i) => i % 2), xs = n.filter((_, i) => !(i % 2)); return Math.min(...ys) < ALTO && (Math.max(...xs) - Math.min(...xs) > 2.4 || Math.max(...ys) - Math.min(...ys) > 2.4); }).join('').replace(/-?\d+\.\d+/g, n => String(+(+n).toFixed(1)));
writeFileSync(OUT + '/img/mapa.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${M.W} ${ALTO}"><defs><path id="t" d="${tierra}"/></defs><use href="#t" y="2.6" fill="#3F7793" opacity=".55"/><use href="#t" y="1.3" fill="#CDBB94"/><use href="#t" fill="#F8EFD9"/></svg>`);

// ── 6. Capturas reales: se enderezan las de la tienda (inglés), que son las más nuevas del juego ──
const CAP = { tierra: [2, 1], mar: [3, 1], cielo: [4, 1], mapa: [5, 1], tienda: [6, 1], mora: [7, 1], mochila: [8, 1] };
if (process.env.CAPTURAS) for (const [k, [n]] of Object.entries(CAP)) console.log(k, n);

// ── 7. Datos por idioma: nombres y textos que el juego ya tiene traducidos ──
mkdirSync(OUT + '/datos', { recursive: true });
const IDS = R.SKINS.map(k => k.id);
// Ubicación real de cada ciudad (misma proyección que scripts/pines-mapa.py): de lejos la página usa los puntos separados del juego; al acercar una región, los reales
const viajeSrc = readFileSync(RAIZ + '/paper-voyager/viaje.js', 'utf8'), geo = viajeSrc.slice(viajeSrc.indexOf('const GEO = ['), viajeSrc.indexOf('\n];', viajeSrc.indexOf('const GEO = [')));
const miller = l => 1.25 * 180 / Math.PI * Math.log(Math.tan(Math.PI / 4 + .4 * l * Math.PI / 180));
const real = [...geo.matchAll(/\[(-?[\d.]+), (-?[\d.]+), '\w+'/g)].map(m => [+(3.5015 * m[2] + 649.18).toFixed(1), +(-4.0208 * miller(+m[1]) + 336.19).toFixed(1)]);
if (real.length !== DESTINOS.length) throw new Error('GEO no coincide con DESTINOS');
writeFileSync(OUT + '/datos/mundo.json', JSON.stringify({ W: M.W, H: ALTO, pts: M.pts, real, reg: DESTINOS.map((_, i) => V.regionOf(i)), regiones: Object.fromEntries(V.REGION_ORDER.map(r => [r, [V.REGIONS[r].color, V.REGIONS[r].dark, V.REGIONS[r].light]])), viajeros: Object.fromEntries(R.SKINS.map(k => [k.id, { trajes: k.skins.map(s => s.id), secreto: k.skins.find(s => s.story)?.id }])) }));
for (const l of ['en', 'es', 'pt', 'fr', 'de', 'it', 'ja', 'ko']) {
  const T = JSON.parse(readFileSync(`${RAIZ}/paper-voyager/i18n/${l}.json`, 'utf8')), g = k => { if (T[k] == null) throw new Error(l + ' ' + k); return T[k]; };
  writeFileSync(`${OUT}/datos/${l}.json`, JSON.stringify({ lugar: DESTINOS.map((_, i) => [g(`dest.${i}.place`), g(`dest.${i}.country`)]), region: Object.fromEntries(V.REGION_ORDER.map(r => [r, g('region.' + r)])),
    porque: Object.fromEntries(IDS.map(i => [i, g(`ficha.${i}.why`)])), sueno: Object.fromEntries(IDS.map(i => [i, g(`ficha.${i}.dreamHint`)])), t: { porque: g('diary.why'), sueno: g('diary.dream'), pasaporte: g('passport.word'), trajes: g('store.outfits'), llegada: g('shot.0'), secreto: g('diary.secret') } }));
}
console.log('listo');
