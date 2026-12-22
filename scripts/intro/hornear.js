// Hornea las capas de la bienvenida (se ejecuta en el navegador; lo llama render.py). Devuelve { out: { nombre: dataURL }, geo }.
// El sol, la nube, las colinas y Nilo son los mismos del juego; el globo es ballSVG (index.html), que llega por parámetro.
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const img = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
const svgURL = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
export async function hornear(ball) {
  const [P, S, E, G] = await Promise.all(['paper', 'scene3d', 'elenco', 'intro-viajero'].map(m => import('/paper-voyager/' + m + '.js')));
  const out = {}, sombra = (x, y, b, c) => { x.shadowOffsetY = y; x.shadowBlur = b; x.shadowColor = c; };
  const save = (n, c) => { out[n] = c.toDataURL('image/png'); };
  { const s = await img(P.artThumb('sol')), k = Math.min(1, 600 / s.width), c = cv(s.width * k, s.height * k); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); save('sol', c); }
  { const s = await img(P.artThumb('nube')), c = cv(s.width + 24, s.height + 24), x = c.getContext('2d'); sombra(x, 5, 10, 'rgba(40,28,50,.18)'); x.drawImage(s, 12, 8); save('nube', c); }
  // colinas: 8 siluetas en 4 capas. [tipo, alto, color, semilla, nieve, margen izquierdo, ancho css, base en vh]
  const H = [
    [['peak', .62, '#C3D6E6', 3, true, -300, 560, 24], ['peak', .5, '#9DBBD3', 7, true, -300, 620, 21]],
    [['dune', .42, '#B7D78E', 11, false, -450, 640, 13], ['dune', .4, '#B1D387', 12, false, -150, 600, 12]],
    [['dune', .36, '#98C46F', 21, false, -410, 600, 5], ['dune', .34, '#93C06A', 22, false, -150, 560, 4]],
    [['dune', .3, '#7DB65C', 31, false, -410, 560, -4], ['dune', .3, '#78B157', 32, false, -150, 520, -5]],
  ];
  const K = 1.4, VH = 8.5, geo = [];
  for (const [i, pair] of H.entries()) {
    const L = [];
    for (const [k, h, col, sd, sn, ml, w, bot] of pair) {
      const im = await img(S.ridgeURL(k, 1, h, col, sd, sn)), g = cv(im.width, im.height); g.getContext('2d').drawImage(im, 0, 0); G.grano(g, 1, 17);
      L.push({ g, ml, w, h: w * im.height / im.width, bot: bot * VH });
    }
    const x0 = Math.min(...L.map(l => l.ml)) - 6, x1 = Math.max(...L.map(l => l.ml + l.w)) + 6, b0 = Math.min(...L.map(l => l.bot)), top = Math.max(...L.map(l => l.bot + l.h)) + 6;
    const c = cv((x1 - x0) * K, (top - b0) * K), x = c.getContext('2d'); sombra(x, 3 * K, 6 * K, 'rgba(40,28,50,.18)');
    for (const l of L) x.drawImage(l.g, (l.ml - x0) * K, (top - l.bot - l.h) * K, l.w * K, l.h * K);
    save('c' + (i + 1), c); geo.push({ capa: 'c' + (i + 1), ml: x0, w: x1 - x0, bottom: Math.min(...pair.map(p => p[7])) + 'vh' });
  }
  // globo: atrás (con la sombra de todo el conjunto) y canasta de adelante; 30 px de margen sobre 480×750
  const bi = ball.indexOf('<g class="inl"'), bj = ball.indexOf('</g>', bi) + 4, open = ball.slice(0, ball.indexOf('>') + 1).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="750"');
  const capa = async s => { const c = cv(480, 750); c.getContext('2d').drawImage(await img(svgURL(s)), 0, 0); return G.grano(c, 2, 17); };
  const bk = await capa(open + ball.slice(ball.indexOf('>') + 1, bi) + '</svg>'), fr = await capa(open + ball.slice(bj));
  const tira = await G.tiraDe(E.heroFor('nilo', 'base').wave), F = G.CUADRO, uno = cv(480, 750);
  { const x = uno.getContext('2d'); x.drawImage(bk, 0, 0); x.drawImage(tira, 0, 0, F, F, .01719 * 480, .391 * 750, .92813 * 480, .92813 * 480); x.drawImage(fr, 0, 0); }
  { const c = cv(540, 810), x = c.getContext('2d'); sombra(x, 22, 26, 'rgba(27,26,58,.22)'); x.drawImage(uno, 30, 30); x.shadowColor = 'transparent'; x.globalCompositeOperation = 'destination-out'; x.drawImage(uno, 30, 30); x.globalCompositeOperation = 'source-over'; x.drawImage(bk, 30, 30); save('globo', c); }
  { const c = cv(540, 810); c.getContext('2d').drawImage(fr, 30, 30); save('canasta', c); }
  save('nilo', tira);
  return { out, geo };
}
