// Tira de cuadros del viajero saludando para la bienvenida (6 cuadros en una sola imagen que el CSS desliza: no redibuja nada).
// La de Nilo viene hecha (intro/nilo.webp). Si el jugador usa otro viajero o traje, se arma una vez con el juego ocioso y se guarda para la próxima apertura.
export const CUADRO = 360;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// grano de cartulina, sólo donde hay dibujo
export function grano(c, blk = 1, amp = 17) {
  const w = c.width, h = c.height, x = c.getContext('2d'), d = x.getImageData(0, 0, w, h), p = d.data, W = Math.ceil(w / blk), N = new Float32Array(W * Math.ceil(h / blk));
  for (let i = 0; i < N.length; i++) N[i] = (Math.random() + Math.random() - 1) * amp;
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const i = (y * w + X) * 4; if (!p[i + 3]) continue;
    const n = N[((y / blk) | 0) * W + ((X / blk) | 0)], r = p[i], g = p[i + 1], b = p[i + 2], L = .299 * r + .587 * g + .114 * b;
    p[i] = (L + (r - L) * 1.12) * 1.03 + n; p[i + 1] = (L + (g - L) * 1.12) * 1.03 + n; p[i + 2] = (L + (b - L) * 1.12) * 1.03 + n;
  }
  x.putImageData(d, 0, 0); return c;
}
const pausa = () => new Promise(r => setTimeout(r));
export async function tiraDe(wave) {
  const n = 6, c = cv(CUADRO * n, CUADRO), o = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    const s = wave[i % wave.length].replace(/<svg\b[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CUADRO}" height="${CUADRO}" viewBox="-12 -16 144 144">`);
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); await im.decode();
    const f = cv(CUADRO, CUADRO); f.getContext('2d').drawImage(im, 0, 0, CUADRO, CUADRO);
    o.drawImage(grano(f, 1, 14), i * CUADRO, 0); await pausa(); // de a un cuadro: no traba el inicio
  }
  return c;
}
const KEY = 'pv.introHero';
export async function guardarTira(clave, wave) {
  try {
    if (clave === 'nilo|base') { localStorage.removeItem(KEY); return; }
    if (JSON.parse(localStorage.getItem(KEY) || '{}').k === clave) return;
    localStorage.setItem(KEY, JSON.stringify({ k: clave, u: (await tiraDe(wave)).toDataURL('image/webp', .85) }));
  } catch (e) {}
}
