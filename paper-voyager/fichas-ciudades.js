// FICHAS DE CIUDAD: sólo datos. El dibujo sale del kit (kit-ciudades.js) y la paleta, la escala, la posición y las lomas
// delanteras se calculan solas (calibradas contra San Francisco). Guía completa en CIUDADES.md.
//
//   mundo / nombre / pais   textos de la fila (nombre = clave estable en español: no cambiarla, la usan rutas y traducciones)
//   color                   semilla de la paleta: el tono de las colinas del destino (se deriva bruma, colinas, suelo, pista)
//   paisaje                 'costa' | 'montana' | 'ciudad' | 'desierto' | 'selva' | 'nieve' (lomas, agua, edificios, horizonte, clima)
//   suelo                   (opcional) otro juego de suelo/pista: 'ciudad' | 'costa' | 'desierto' | 'montana' | 'selva' | 'nieve' | 'pueblo'
//   monumento               capas de piezas del kit, de atrás hacia adelante: [[pieza, pieza], [pieza]]
//   adornos                 los 3 adornos de costado (grande, chico, farol) de adornos.js
//   hora, clima, horizonte  (opcionales) por defecto salen del paisaje
//   composicion             (opcional) sobrescribe lo automático: { escala, x, tapar, agua, enAgua, edificios, laterales, fore, foreExtra }
//   paleta                  (opcional) sobrescribe colores sueltos: { fog, c1, c2, around, ground, hill }
import * as K from './kit-ciudades.js';
const { P, R, Ln, f1, luz, shade, farol } = K;
let sdl = 1; const semillaLocal = n => { sdl = n; }, rl = () => (sdl = (Math.imul(sdl, 1664525) + 1013904223) >>> 0) / 4294967296; // azar repetible para las fichas

export const FICHAS = {};

// ── San Francisco (la REFERENCIA aprobada): Golden Gate completo, lomas de Marin y del Presidio delante. Sin agua: así quedó aprobado ──
FICHAS['San Francisco'] = {
  mundo: 'PUENTE', nombre: 'San Francisco', pais: 'EE.UU.', color: '#B0BCC8', paisaje: 'costa', suelo: 'ciudad', hora: 9.5,
  monumento: [[K.puenteColgante()]],
  composicion: { agua: false },
  adornos: ['cipres', 'tranviaSF', 'farolModerno'],
};

// ── Melbourne: estación Flinders Street. Fachada larga ocre con franjas crema y dos pisos de arcos, pabellón de entrada con la
// cúpula de cobre verde, torre del reloj en la punta y torrecita en la otra. Delante, la ciudad baja ──
{ const ocre = '#D6A866', crema = '#E9D3A6', cobre = '#86A890';
  FICHAS['Melbourne'] = {
    mundo: 'ESTACIÓN', nombre: 'Melbourne', pais: 'Australia', color: '#A4BED2', paisaje: 'ciudad', hora: 15,
    monumento: [
      [K.fachada({ x0: 10, x1: 112, y0: 74, c: ocre, pisos: [{ tipo: 'arcos', n: 10 }, { tipo: 'arcos', n: 10 }], sombra: 0 })],
      [K.torreReloj({ x: 19, w: 15, top: 26, c: ocre, cTecho: cobre, techo: 'cupula' }),
        K.fachada({ x0: 36, x1: 72, y0: 60, c: luz(ocre, .08), pisos: [{ tipo: 'ventanas', n: 4 }, { tipo: 'puertas', n: 3 }], sombra: .18 }),
        K.cupula({ x: 54, y: 50, w: 30, tipo: 'semi', c: cobre, tambor: 9, cTambor: crema }),
        K.torreReloj({ x: 104, w: 10, top: 54, c: ocre, cTecho: cobre, reloj: false })],
    ],
    composicion: { tapar: .2, solo: true }, // sin nada delante: la estación resalta sola
    adornos: ['arbolUrbano', 'buzon', 'farolModerno'],
  };
}

// ── Ha Long: peñascos de caliza en tres capas (los de atrás más pálidos, con bruma) y el junco navegando en la bahía, metido en el agua ──
FICHAS['Ha Long'] = {
  mundo: 'BAHÍA', nombre: 'Ha Long', pais: 'Vietnam', color: '#9CC2B2', paisaje: 'costa', suelo: 'montana', hora: 10, horizonte: 'peak',
  monumento: [
    [K.karst({ x: 28, h: 70, w: 15, c: '#B9CBBE', veg: '#A9C0AC', seed: 1 }), K.karst({ x: 90, h: 84, w: 17, c: '#B4C8BA', veg: '#A4BCA7', seed: 2 })],
    [K.karst({ x: 56, h: 100, w: 17, c: '#95AE9C', veg: '#83A189', seed: 3 }), K.karst({ x: 112, h: 66, w: 12, c: '#9AB2A0', veg: '#88A68D', seed: 4 })],
    [K.karst({ x: 12, h: 56, w: 12, c: '#7F9C89', veg: '#6F8F78', seed: 5 }), K.karst({ x: 76, h: 46, w: 11, c: '#84A08D', veg: '#73937B', seed: 6 })],
  ],
  cAgua: '#A6C6C0',
  composicion: { tapar: .2, aguaAlto: 1.4, enAgua: ({ y0 }) => {
    const wl = y0 + 9, j = K.junco({ x: 66, y: wl, s: .62, c: '#86604C', vela: '#C49272' });
    // reflejo invertido y ondas: el barco está EN el agua, no pegado delante
    return { bajo: `<g opacity=".25" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${j.f}</g>`, f: j.f, d: j.d + Ln(`M48 ${f1(wl + 1.6)} h12 M72 ${f1(wl + 2.4)} h12 M58 ${f1(wl + 4)} h9`, '#E6F1EE', 1, ' opacity=".9"') }; } },
  adornos: ['palmeraTropical', 'loto', 'farolPapel'],
};

// ── Hội An: hilera de casas-tienda amarillas de teja (dos alturas, unas delante de otras), persianas, balcones de madera y
// guirnaldas de farolitos de seda; delante el río Thu Bồn con farolitos flotando ──
{ const am = ['#DDB45E', '#D4A653', '#E2C07A', '#CF9F55', '#DAB066', '#D8A85A'];
  const casa = (x, w, h, i, o = {}) => K.casas({ x0: x, defs: [{ w, h, c: am[i % am.length], ...o }], cTecho: '#8E5C48', cPersiana: i % 2 ? '#6E968A' : '#7C93A6' });
  FICHAS['Hoi An'] = {
    mundo: 'FAROLES', nombre: 'Hoi An', pais: 'Vietnam', color: '#D9A88A', paisaje: 'costa', suelo: 'pueblo', hora: 18.8, clima: 'lanterns',
    monumento: [
      [casa(10, 30, 68, 1, { pisos: 2, farol: false }), casa(46, 30, 74, 3, { pisos: 2, farol: false }), casa(82, 30, 66, 5, { pisos: 2, farol: false })],
      [casa(0, 24, 40, 0, { pisos: 1 }), casa(36, 20, 36, 2, { pisos: 1 }), casa(68, 24, 42, 4, { pisos: 1 }), casa(103, 17, 36, 1, { pisos: 1 }),
        K.farolitos({ x0: 6, x1: 114, y: 56, y1: 58, comba: 3, n: 8, colores: ['#C85A40', '#D9A040', '#B8607A', '#C87A44'] })],
    ],
    cAgua: '#B9C6B4',
    composicion: { escala: .9, tapar: .17, aguaAlto: .85, enAgua: ({ y0 }) => ({ f: '', d: [[24, 6, '#C85A40'], [46, 10, '#D9A040'], [70, 7, '#B8607A'], [92, 11, '#C85A40']].map(([x, dy, c]) =>
      `<ellipse cx="${x}" cy="${f1(y0 + dy + 2)}" rx="3.6" ry="1" fill="${luz(c, .4)}" opacity=".6"/>` + P(`M${x - 2.4} ${f1(y0 + dy)} h4.8 l-1 2 h-2.8Z`, '#7A5A44') + `<ellipse cx="${x}" cy="${f1(y0 + dy - 1.8)}" rx="2" ry="2.2" fill="${c}"/>`).join('') }) },
    adornos: ['bambu', 'loto', 'farolSeda'],
  };
}

// ── Capadocia: chimeneas de hada con su sombrero de basalto en tres capas (atrás más pálidas) y globos al amanecer entre ellas ──
FICHAS['Capadocia'] = {
  mundo: 'GLOBOS', nombre: 'Capadocia', pais: 'Turquía', color: '#DCA78C', paisaje: 'desierto', horizonte: 'peak', hora: 6.9,
  monumento: [
    [K.macizo({ x0: 2, x1: 118, alto: 44, c: '#E6CCB4', seed: 3 }), K.globo({ x: 24, y: 30, r: 8.5, c: '#C27A62', c2: '#E2C285' }), K.globo({ x: 70, y: 14, r: 6, c: '#8696AE', c2: '#E8D6B4' }), K.globo({ x: 98, y: 34, r: 5, c: '#D2A458', c2: '#C27A62' })],
    [K.chimenea({ x: 32, h: 68, w: 18, c: '#E0C2A2', sombrero: '#AC8E7A', cuevas: 2, seed: 1 }), K.chimenea({ x: 59, h: 84, w: 19, c: '#DDBE9C', sombrero: '#A48674', cuevas: 3, seed: 2 }),
      K.chimenea({ x: 87, h: 70, w: 18, c: '#E0C2A2', sombrero: '#AC8E7A', cuevas: 2, seed: 3 })],
    [K.chimenea({ x: 12, h: 44, w: 15, c: '#D4AE8C', sombrero: '#94786A', cuevas: 1, seed: 4 }), K.chimenea({ x: 73, h: 42, w: 14, c: '#D6B08E', sombrero: '#96796A', cuevas: 1, seed: 5 }),
      K.chimenea({ x: 108, h: 48, w: 14, c: '#D4AE8C', sombrero: '#94786A', cuevas: 2, seed: 6 })],
  ],
  composicion: { tapar: .22 },
  adornos: ['cipres', 'rocaArena', 'farolDesierto'],
};

// ═════════════════════════ Tanda 2 ═════════════════════════

// ── Krabi: la torre de caliza de Railay / Ko Poda, alta y con sus chorreaduras naranjas, peñascos pálidos detrás y una barca de
// cola larga (con sus cintas de colores en la proa) navegando en el agua turquesa, con su reflejo. Caliza tibia: no es Ha Long ──
FICHAS['Krabi'] = {
  mundo: 'COSTA', nombre: 'Krabi', pais: 'Tailandia', color: '#94C6C2', paisaje: 'costa', suelo: 'costa', hora: 12, horizonte: 'peak',
  monumento: [
    [K.karst({ x: 24, h: 56, w: 13, c: '#CFC2AA', veg: '#AFC2A0', seed: 11 }), K.karst({ x: 101, h: 62, w: 13, c: '#CCBEA6', veg: '#AABE9C', seed: 12 })],
    [K.karst({ x: 64, h: 102, w: 21, c: '#C6AA8C', veg: '#7FA070', seed: 13, vetas: '#B97A52' })],
    [K.karst({ x: 13, h: 40, w: 11, c: '#B89C80', veg: '#6F9464', seed: 14, vetas: '#A8704E' }), K.karst({ x: 92, h: 34, w: 9, c: '#BCA084', veg: '#729666', seed: 15 })],
  ],
  cAgua: '#9CCCC6',
  composicion: { tapar: .2, aguaAlto: 1.35, enAgua: ({ y0 }) => {
    const wl = y0 + 8, b = K.colaLarga({ x: 40, y: wl, s: .62, c: '#94684C', toldo: '#CDB58C' });
    return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M20 ${f1(wl + 1.8)} h10 M48 ${f1(wl + 2.6)} h12 M30 ${f1(wl + 4.2)} h8`, '#E8F4F0', 1, ' opacity=".9"') }; } },
  adornos: ['palmeraTropical', 'estrella', 'farolTiki'],
};

// ── Phi Phi: Maya Bay. Dos paredes de caliza enfrentadas que encierran la bahía (la de la izquierda con su cara en sombra, la de la
// derecha iluminada), el fondo de la bahía más pálido entre ellas y las barcas de cola larga fondeadas en el agua turquesa ──
FICHAS['Phi Phi'] = {
  mundo: 'ISLA', nombre: 'Phi Phi', pais: 'Tailandia', color: '#8CC8C8', paisaje: 'costa', suelo: 'costa', hora: 14, horizonte: 'peak',
  monumento: [
    [K.acantilado({ x0: 40, x1: 84, h: 58, c: '#CEC6B2', veg: '#AEC2A2', cara: 'der', seed: 21 })],
    [K.acantilado({ x0: 4, x1: 44, h: 98, c: '#B8A88E', veg: '#7E9E72', cara: 'der', seed: 22, vetas: '#A88A6A' }),
      K.acantilado({ x0: 80, x1: 116, h: 88, c: '#B2A48A', veg: '#7A986E', cara: 'izq', seed: 23, vetas: '#A08466' })],
  ],
  cAgua: '#94CCC8',
  composicion: { tapar: .2, aguaAlto: 1.3, enAgua: ({ y0 }) => {
    const wl = y0 + 7, a = K.colaLarga({ x: 42, y: wl, s: .46, c: '#8E644A', toldo: '#CDB58C' }), b = K.colaLarga({ x: 84, y: wl + 3, s: .52, c: '#9A6E50', toldo: '#D2BC94', dir: -1, cintas: ['#7FA8B0', '#C8705A'] });
    return { bajo: `<g opacity=".2" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${a.f}</g><g opacity=".2" transform="translate(0 ${f1(2 * (wl + 3))}) scale(1 -1)">${b.f}</g>`, f: a.f + b.f, d: a.d + b.d + Ln(`M26 ${f1(wl + 2)} h9 M66 ${f1(wl + 6)} h12`, '#E8F4F0', 1, ' opacity=".9"') }; } },
  adornos: ['sombrilla', 'velero', 'farolTiki'],
};

// ── Hanói: lago Hoàn Kiếm. La Torre de la Tortuga (Tháp Rùa) en su islote y el puente rojo Thê Húc en arco; detrás, apagadas, las
// casas tubo del barrio viejo. El lago va delante (agua con brillos). Distinto de Hoi An (casas amarillas con farolitos) ──
{ const piedra = '#CDBE98', P2 = K.tonos(piedra), musgo = '#8E9A78';
  // Torre de la Tortuga: tres cuerpos que se angostan, arcos en el de abajo, óculo en el del medio y remate de techo curvo
  const torre = (x, b) => { const cuerpos = [[38, 26], [28, 17], [19, 12]]; let f = '', d = '', y = b;
    cuerpos.forEach(([w, h], i) => { f += K.R(x - w / 2, y - h, w, h + (i ? 1 : 0), piedra) + K.R(x - w / 2 - 1.6, y - h - 1.4, w + 3.2, 2.6, P2.luz);
      if (i === 0) [-11, 0, 11].map(dx => d += K.arco(x + dx - 3.8, y - h + 7, 7.6, h - 7, '#6E604E'));
      if (i === 1) d += K.C(x, y - h / 2, 3.2, '#6E604E') + K.arco(x - 11, y - h + 4, 4, h - 6, '#6E604E') + K.arco(x + 7, y - h + 4, 4, h - 6, '#6E604E');
      if (i === 2) d += K.arco(x - 2, y - h + 2.6, 4, h - 3.6, '#6E604E');
      d += K.R(x + w / 2 - w * .24, y - h, w * .24, h, P2.som, K.SOMBRA) + K.Ln(`M${x - w / 2 + 1.5} ${f1(y - h + 2)} q1 ${f1(h * .4)} 0 ${f1(h * .7)}`, musgo, 1.4, ' opacity=".5"'); y -= h + 1.4; });
    const r = K.techoTeja({ x0: x - 8, x1: x + 8, y: y + 1, alto: 7, c: '#9E7E62', vuelo: 3, curva: 2.6 }); f += r.f; d += r.d + K.R(x - .6, y - 9, 1.2, 4, '#9E7E62');
    return { f, d, box: [x - 21, y - 12, x + 21, 118] }; };
  const tubo = (x0, defs) => K.casas({ x0, defs, techo: 'teja', cTecho: '#BCA49A', balcon: false, farolitos: false, puertas: false, cPersiana: '#B4C0BA' });
  FICHAS['Hanói'] = {
    mundo: 'LAGO', nombre: 'Hanói', pais: 'Vietnam', color: '#A8C2B4', paisaje: 'costa', suelo: 'ciudad', hora: 15, horizonte: 'city', clima: 'leaves',
    monumento: [
      [tubo(2, [{ w: 12, h: 40, c: '#E2CFA8' }, { w: 11, h: 46, c: '#CFD6C4' }, { w: 12, h: 38, c: '#E4C6B4' }, { w: 11, h: 44, c: '#D8CCA8' }, { w: 12, h: 50, c: '#C8D2CC' },
        { w: 11, h: 40, c: '#E2CFA8' }, { w: 12, h: 46, c: '#DCC2B8' }, { w: 11, h: 42, c: '#CFD6C4' }, { w: 12, h: 48, c: '#E0CCA4' }, { w: 12, h: 40, c: '#D4C8B8' }])],
      [torre(84, 106), K.macizo({ x0: 60, x1: 110, base: 118, alto: 16, c: '#8FA486', ondas: 4, seed: 9 })],
      [K.puenteCurvo({ x0: 6, x1: 64, y: 92, alto: 9, c: '#B26E60', patas: 4 })],
    ],
    cAgua: '#A4C4BC',
    composicion: { tapar: .12, aguaAlto: .62, laterales: .8 },
    adornos: ['arbolUrbano', 'puesto', 'farolRojo'],
  };
}

// ── Osaka: el Castillo de Osaka. Torre blanca de cinco pisos que se angostan, techos verdes curvos con hastiales (uno curvo),
// el último piso oscuro con friso y shachihoko dorados, sobre su muralla de piedra en talud. Atardecer tibio, ciudad baja delante ──
{ const t = K.tenshu({ x: 60, y0: 82, anchos: [62, 52, 43, 34, 26], hp: 9.5, c: '#EDE6D8', cTecho: '#7FA096', oro: '#C9A65A', cAlto: '#56686A' }), T = t.techos;
  const g = (i, dx, k = .75, curvo = false) => K.hastial({ x: T[i].x + dx, y: T[i].y - T[i].alto * .2, w: T[i].w * .3 * k, h: T[i].alto * 1.25 * k, marco: '#7FA096', c: '#EDE6D8', oro: '#C9A65A', curvo });
  FICHAS['Osaka'] = {
    mundo: 'CASTILLO', nombre: 'Osaka', pais: 'Japón', color: '#C8B0A6', paisaje: 'ciudad', hora: 17, clima: 'petals',
    monumento: [
      [t],
      [g(0, -15, .6), g(0, 15, .6), g(1, 0, .85), g(2, 0, .75, true), g(3, 0, .6)],
      [K.muro({ x0: 20, x1: 100, y: 82, piedra: true, talud: 12, c: '#B8B0A0', seed: 6 })],
    ],
    composicion: { tapar: .16, solo: true }, // sin edificios bajos al pie: chocaban con los edificios grandes del fondo; la muralla apoya directo
    adornos: ['cerezo', 'expendedora', 'farolPiedra'],
  };
}

// ── Pekín: la Puerta del Meridiano de la Ciudad Prohibida. Muro rojo con sus tres arcos completos, pabellón de doble techo dorado
// arriba y dos pabellones laterales. Rojos y dorados apagados. Sin capas delante (solo): la puerta y los arcos se leen enteros ──
{ const rojo = '#C99482', oro = '#DCC290', verde = '#96B2A8';
  FICHAS['Pekín'] = {
    mundo: 'MURALLA', nombre: 'Pekín', pais: 'China', color: '#BC9C88', paisaje: 'ciudad', hora: 14.5, clima: 'lanterns',
    monumento: [
      [K.pabellon({ x0: 6, x1: 30, y: 58, c: rojo, cTecho: oro, cBanda: verde, columnas: 3, alto: 8, vuelo: 4 }), K.pabellon({ x0: 90, x1: 114, y: 58, c: rojo, cTecho: oro, cBanda: verde, columnas: 3, alto: 8, vuelo: 4 }),
        K.pabellon({ x0: 30, x1: 90, y: 50, c: rojo, cTecho: oro, cBanda: verde, columnas: 7, techos: 2, alto: 11, vuelo: 7, alto2: 10 })],
      [K.muro({ x0: 4, x1: 116, y: 72, c: '#CA9482', cTeja: oro, pilastras: 8, arcos: [{ x: 40, w: 11, h: 28 }, { x: 60, w: 13, h: 33 }, { x: 80, w: 11, h: 28 }] })],
    ],
    composicion: { solo: true, escala: .8, centro: 3.2 }, // un poco a la izquierda: el farol del costado derecho no tapa el tercer arco
    adornos: ['pino', 'rocaGris', 'farolRojo'],
  };
}

// ── Busan: la aldea cultural de Gamcheon vista desde el puerto. Un cerro verde en el centro con las casitas de colores fuertes
// trepando en hileras (techos planos de color, ventanitas, la escalera blanca en zigzag) y delante el puerto con barcos de pesca ──
{ const PAS = ['#EE9F8C', '#7FC0D8', '#F2CF62', '#9CCB7E', '#E59AC0', '#93A6E2', '#F4B46A'], TE = ['#3F8FB0', '#2F8F86', '#D2573E', '#6C6CB8', '#E0A040'];
  const fila = (y, x0, x1, seed, step) => { let f = '', i = seed;
    for (let x = x0; x < x1 - 2; x += step, i++) { const w = step - .7, top = y + ((i * 5) % 3) * 1.3, c = PAS[(i * 3) % PAS.length], te = TE[i % TE.length], Tc = K.tonos(c);
      f += K.R(x, top, w, 118 - top, c) + K.R(x - .6, top - 2.2, w + 1.2, 2.6, te)
        + K.R(x + w * .16, top + 3.6, w * .26, 3.2, '#4E5068', ' opacity=".75"') + K.R(x + w * .58, top + 3.6, w * .26, 3.2, '#4E5068', ' opacity=".75"')
        + K.R(x + w * .16, top + 3.6, w * .26, .8, '#FFFFFF', ' opacity=".5"') + K.R(x + w * .58, top + 3.6, w * .26, .8, '#FFFFFF', ' opacity=".5"')
        + K.R(x + w * .78, top, w * .22, 118 - top, Tc.som, ' opacity=".45"') + K.R(x, top + .4, w, 1, Tc.osc, ' opacity=".35"'); }
    return f; };
  const cerro = 'M-2 118 Q6 100 18 86 Q34 66 48 48 Q56 38 62 36 Q70 35 78 42 Q94 58 106 80 Q114 96 122 118Z';
  const pueblo = [fila(46, 50, 76, 1, 8.5), fila(58, 38, 88, 4, 9), fila(71, 26, 98, 7, 9.5), fila(85, 14, 108, 2, 10), fila(99, 2, 118, 3, 10.5)].join('')
    + Ln('M58 118 L60 110 L66 108 L68 99 L62 96 L64 86 L70 84 L72 74 L66 71 L68 62', '#FBF4E6', 2.2);
  FICHAS['Busan'] = {
    mundo: 'LADERA', nombre: 'Busan', pais: 'Corea del Sur', color: '#9CC0CE', paisaje: 'costa', suelo: 'pueblo', hora: 15.5, clima: 'petals', horizonte: 'peak',
    monumento: [
      [{ f: P(cerro, '#8FB48A'), d: `<clipPath id="bscerro"><path d="${cerro}"/></clipPath><g clip-path="url(#bscerro)">${pueblo}`
          + P('M62 36 Q70 35 78 42 Q94 58 106 80 Q114 96 122 118 L112 118 Q104 86 92 66 Q82 50 70 40Z', '#5F7E5C', ' opacity=".3"') + '</g>', box: [-2, 33, 122, 118] }],
    ],
    cAgua: '#8FBCCB',
    composicion: { tapar: .16, tamano: 1.05, aguaAlto: 1, enAgua: ({ y0 }) => {
      const wl = y0 + 8, barco = (x, c, s = 1, dir = 1) => P(`M${x - 7 * s} ${f1(wl)} L${x + 7 * s} ${f1(wl)} L${x + 5 * s * dir} ${f1(wl + 2.6 * s)} L${x - 5 * s} ${f1(wl + 2.6 * s)}Z`, c)
        + K.R(x - 2.6 * s - dir * 1.4 * s, wl - 4.2 * s, 4.6 * s, 4.2 * s, '#F2EEE6') + K.R(x - 2.2 * s - dir * 1.4 * s, wl - 3.4 * s, 1.6 * s, 1.4 * s, '#5A6A80')
        + Ln(`M${f1(x + 3 * s)} ${f1(wl)} V${f1(wl - 8 * s)}`, '#5E5864', .6) + Ln(`M${f1(x + 3 * s)} ${f1(wl - 7.6 * s)} L${f1(x + 7.4 * s)} ${f1(wl - .6)}`, '#5E5864', .4);
      const b = barco(34, '#D2573E', .9) + barco(84, '#3F8FB0', 1.05, -1);
      return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl + 5)}) scale(1 -1)">${b}</g>`, f: b, d: Ln(`M20 ${f1(wl + 4)} h12 M66 ${f1(wl + 5)} h10 M96 ${f1(wl + 3.6)} h12`, '#E6F2F2', 1, ' opacity=".9"') }; } },
    adornos: ['cerezo', 'pagodita', 'farolPapel'],
  };
}

// ── Gyeongju: el templo Bulguksa. La gran terraza de piedra con sus escalinatas-puente (Cheongungyo y Chilbogyo, con el ojo en
// arco), la galería y la puerta Jahamun arriba y el salón Daeungjeon detrás: madera roja, friso dancheong verde, tejas grises ──
{ const madera = '#B4705E', teja = '#8A8C92', danc = '#7FA294', piedra = '#CFC4AC';
  FICHAS['Gyeongju'] = {
    mundo: 'TEMPLO', nombre: 'Gyeongju', pais: 'Corea del Sur', color: '#A8BC9C', paisaje: 'montana', hora: 10.5, clima: 'petals',
    monumento: [
      [K.pabellon({ x0: 42, x1: 110, y: 40, c: madera, cTecho: teja, cBanda: danc, columnas: 5, alto: 15, vuelo: 8 })],
      [K.pabellon({ x0: 2, x1: 118, y: 58, c: madera, cTecho: teja, cBanda: danc, columnas: 14, alto: 7, vuelo: 4, celosia: false })],
      [K.pabellon({ x0: 14, x1: 52, y: 50, c: madera, cTecho: teja, cBanda: danc, columnas: 3, alto: 12, vuelo: 6 })],
      [K.muro({ x0: 4, x1: 116, y: 72, piedra: true, c: piedra, seed: 8, pilastras: 9 })],
      [K.escalinata({ x: 33, w: 13, y: 70, c: '#D8CEB8', ojo: .32 }), K.escalinata({ x: 87, w: 11, y: 74, c: '#D8CEB8', ojo: .34 })],
    ],
    composicion: { tapar: .26, tamano: .85, laterales: 1.2, solo: true }, // solo el templo, sin lomas delante
    adornos: ['pino', 'pagodita', 'farolPiedra'],
  };
}

// ═════════════════════════ Tanda 3: África austral ═════════════════════════
// Cinco rehechas en su lugar de siempre (Madagascar, Kilimanjaro, Nairobi, Zanzíbar, Ciudad del Cabo) y tres nuevas sobre la
// ruta overland Ciudad del Cabo → Namibia → Cataratas Victoria (Sossusvlei, Swakopmund, Cataratas Victoria). Iconos distintos entre
// vecinas: meseta con mantel de nube, volcán nevado, jirafas con la ciudad detrás, edificio de galerías con dhow, avenida de baobabs,
// duna roja con árboles muertos, faro de costa atlántica y cortinas de agua.

// ── Ciudad del Cabo: Table Mountain vista desde la bahía de la Mesa. La meseta larga y a nivel con su "mantel" de nube, Devil's Peak
// a la izquierda (más pálido, detrás) y Lion's Head a la derecha, con las casas de colores de Bo-Kaap pintadas en su falda (sin borde
// propio, como Gamcheon en Busan). Delante, la bahía ──
{ const BK = ['#D8A8B0', '#DCC58E', '#9FC2B4', '#AAB6D6', '#D9A58E', '#B8CC98', '#C6B0D2'];
  const diablo = { f: P('M0 118 Q4 96 10 78 Q14 64 19 54 Q21 51 23 54 Q27 64 32 70 Q38 74 44 76 L48 118Z', '#BCC4CE'),
    d: P('M19 54 Q21 51 23 54 Q27 64 32 70 Q38 74 44 76 L48 118 L34 118 Q28 82 19 54Z', '#9CA6B4', ' opacity=".45"') + Ln('M8 82 Q12 66 18 56', '#D6DCE2', 1.1, ' opacity=".8"'), box: [0, 51, 48, 118] };
  const leon = (() => { // Lion's Head (cono de cumbre redondeada) y el lomo de Signal Hill que baja hacia el mar
    const c = '#9EAAAC', T = K.tonos(c), s = 'M70 118 Q80 106 88 96 Q93 88 96 76 Q99 66 104 66 Q109 66 111 74 Q113 84 117 90 Q119 93 120 94 L120 118Z';
    let d = P('M104 66 Q109 66 111 74 Q113 84 117 90 Q119 93 120 94 L120 118 L112 118 Q110 98 107 82 Q106 72 104 66Z', T.som, ' opacity=".42"')
      + Ln('M93 86 Q96 74 102 68', T.luz, 1.2, ' opacity=".8"') + Ln('M97 77 L110 76 M93 86 L113 85', T.lin, .7, ' opacity=".35"');
    // Bo-Kaap: casitas de techo plano con pretil, en escalones sobre la falda; colores apagados hacia el papel
    [[76, 100, 3], [82, 95, 3], [88, 90, 2]].forEach(([x0, y, n], fi) => { for (let i = 0; i < n; i++) { const x = x0 + i * 4.6, yy = y + i * 1.1 + (i % 2) * .6, cc = K.mix(BK[(i * 3 + fi * 2) % BK.length], '#F2EBDF', .3), Tc = K.tonos(cc);
      d += R(x, yy, 4.3, 118 - yy, cc) + R(x - .2, yy - 1, 4.7, 1.2, Tc.osc, ' opacity=".7"') + R(x + .8, yy + 1.8, 1.1, 1.6, '#6E6A78', ' opacity=".7"') + R(x + 2.5, yy + 1.8, 1.1, 1.6, '#6E6A78', ' opacity=".7"') + R(x + 3.3, yy, 1, 118 - yy, Tc.som, ' opacity=".4"'); } });
    return { f: P(s, c), d, box: [70, 66, 120, 118] }; })();
  FICHAS['Ciudad del Cabo'] = {
    mundo: 'MESETA', nombre: 'Ciudad del Cabo', pais: 'Sudáfrica', color: '#A8B8C6', paisaje: 'costa', suelo: 'ciudad', hora: 11, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [diablo],
      [K.mesa({ x0: 2, x1: 116, xa: 36, xb: 88, top: 50, c: '#A4AEBA', seed: 3, pared: .26 })],
      [K.nube({ x0: 37, x1: 87, y: 53, h: 4, c: '#F2F0EC', seed: 2, jorobas: 8 })],
      [leon],
    ],
    cAgua: '#A6C2CC',
    composicion: { tapar: .18, laterales: .9 },
    adornos: ['palmera', 'arbusto', 'farolMediterraneo'],
  };
}

// ── Madagascar: la Avenida de los Baobabs al atardecer. Baobabs de Grandidier (columnas lisas con la copa corta y plana) en tres
// capas que se alejan hacia el fondo, los de atrás más pálidos; tierra roja ──
FICHAS['Madagascar'] = {
  mundo: 'BAOBABS', nombre: 'Madagascar', pais: 'Avenida de los Baobabs', color: '#D8A48C', paisaje: 'desierto', hora: 17.2, clima: 'leaves', horizonte: 'dune',
  monumento: [
    [K.baobab({ x: 50, h: 52, w: 4, c: '#DCC2AE', hoja: '#B8BC9C', seed: 1, ramas: 5 }), K.baobab({ x: 70, h: 48, w: 3.8, c: '#DCC2AE', hoja: '#B8BC9C', seed: 2, ramas: 5 }),
      K.baobab({ x: 10, h: 54, w: 4.2, c: '#D8BEA8', hoja: '#B4B898', seed: 3, ramas: 5 }), K.baobab({ x: 112, h: 50, w: 4, c: '#D8BEA8', hoja: '#B4B898', seed: 4, ramas: 5 }),
      K.baobab({ x: 40, h: 44, w: 3.6, c: '#DEC6B2', hoja: '#BCC0A0', seed: 9, ramas: 4 }), K.baobab({ x: 94, h: 46, w: 3.6, c: '#DEC6B2', hoja: '#BCC0A0', seed: 10, ramas: 4 }),
      K.baobab({ x: 20, h: 40, w: 3.4, c: '#DEC6B2', hoja: '#BCC0A0', seed: 11, ramas: 4 }), K.baobab({ x: 78, h: 42, w: 3.4, c: '#DEC6B2', hoja: '#BCC0A0', seed: 12, ramas: 4 })],
    [K.baobab({ x: 60, h: 74, w: 5.4, c: '#CDAA90', hoja: '#9EAA82', seed: 5 }), K.baobab({ x: 102, h: 70, w: 5.2, c: '#CDAA90', hoja: '#9EAA82', seed: 6 })],
    [K.baobab({ x: 28, h: 104, w: 7.6, c: '#BE9478', hoja: '#8C9C70', seed: 7 }), K.baobab({ x: 84, h: 96, w: 7.2, c: '#C29A7E', hoja: '#8C9C70', seed: 8 })],
  ],
  composicion: { tapar: .24, tamano: .86, laterales: 1.3 },
  adornos: ['acacia', 'rocaArena', 'farolDesierto'], // sin el adorno 'baobab' (dos bolitas verdes: arbolito de bolita)
};

// ── Kilimanjaro: el Kibo visto desde la sabana de Amboseli. Cumbre ancha y casi plana con el casquete de glaciares, el Mawenzi
// dentado a la izquierda, la franja de nubes que ciñe la montaña y dos acacias paraguas al pie. Sabana llana delante (lomas, no picos) ──
{ const mawenzi = { f: P('M0 118 L0 86 Q5 78 9 70 L12 62 L15 66 L18 56 L21 61 L24 54 L27 63 Q31 74 40 90 L46 118Z', '#B8B0C2'),
    d: P('M24 54 L27 63 Q31 74 40 90 L46 118 L34 118 Q30 88 24 54Z', '#9890A6', ' opacity=".45"') + P('M12 62 L15 66 L18 56 L21 61 L24 54 L23.4 60 L20.6 64 L18.4 61 L15.4 69 L12.6 66Z', '#EEF0F2', ' opacity=".85"'), box: [0, 54, 46, 118] };
  FICHAS['Kilimanjaro'] = {
    mundo: 'SABANA', nombre: 'Kilimanjaro', pais: 'Tanzania', color: '#CBB78E', paisaje: 'desierto', hora: 9.5, clima: 'leaves', horizonte: 'dune',
    monumento: [
      [mawenzi],
      [K.volcan({ x0: 0, x1: 120, xa: 42, xb: 92, top: 46, c: '#A49CB0', nieve: '#F0F1F2', bajaNieve: 11, seed: 2 })],
      [K.nube({ x0: 30, x1: 76, y: 84, h: 5, c: '#F2EEE6', seed: 4, jorobas: 5 }), K.nube({ x0: 84, x1: 116, y: 80, h: 4.5, c: '#F2EEE6', seed: 5, jorobas: 4 })],
      [K.acacia({ x: 24, h: 30, w: 15, c: '#7E6A58', copa: '#93A06E', seed: 1 }), K.acacia({ x: 98, h: 24, w: 11, c: '#7E6A58', copa: '#98A472', seed: 2 })],
    ],
    composicion: { tapar: .16 },
    adornos: ['acacia', 'mata', 'farolDesierto'],
  };
}

// ── Nairobi: el Parque Nacional de Nairobi, la única sabana con rascacielos detrás. Jirafas (una comiendo de la acacia) y,
// pálida al fondo, la ciudad con el Kenyatta International Convention Centre (torre cilíndrica con su sombrero) ──
{ const cd = '#C4C2CE', T = K.tonos(cd);
  const kicc = (() => { const x = 50, w = 6; // torre cilíndrica con aletas verticales, platillo y sombrero cónico arriba
    const f = R(x - w, 40, w * 2, 78, cd) + P(`M${x - w - 4} 40 L${x + w + 4} 40 L${x + w + 2} 36.6 L${x - w - 2} 36.6Z`, cd) + P(`M${x - w + 1} 36.8 L${x} 29 L${x + w - 1} 36.8Z`, K.shade(cd, .12));
    let d = ''; for (let i = 1; i < 6; i++) d += R(x - w + i * w * 2 / 6 - .35, 42, .7, 76, T.lin, ' opacity=".45"');
    for (let y = 46; y < 116; y += 4.5) d += R(x - w, y, w * 2, .7, T.luz, ' opacity=".6"');
    d += R(x + w * .3, 40, w * .7, 78, T.som, K.SOMBRA) + R(x - w - 4, 39.4, w * 2 + 8, .9, T.osc, ' opacity=".5"');
    return { f, d, box: [x - w - 4, 29, x + w + 4, 118] }; })();
  const torres = [[6, 24, 72, '#C8C6D0'], [26, 40, 58, '#C0C0CC'], [62, 76, 52, '#CACAD2'], [78, 92, 66, '#C2C2CC'], [96, 114, 76, '#CACAD2']]
    .map(([x0, x1, y0, c]) => K.fachada({ x0, x1, y0, c, pisos: Array.from({ length: Math.round((118 - y0) / 9) }, () => ({ tipo: 'ventanas', n: Math.round((x1 - x0) / 4) })), cornisa: true, sombra: .22 }));
  FICHAS['Nairobi'] = {
    mundo: 'SABANA', nombre: 'Nairobi', pais: 'Kenia', color: '#CDBB8C', paisaje: 'desierto', hora: 15, clima: 'leaves', horizonte: 'city',
    monumento: [
      [...torres, kicc],
      [K.acacia({ x: 94, h: 52, w: 24, c: '#7A6452', copa: '#8E9C68', seed: 3 })],
      [K.jirafa({ x: 76, s: .86, dir: 1, cuello: 1, c: '#D6AE7C', mancha: '#A47250' }), K.jirafa({ x: 34, s: .74, dir: -1, c: '#D9B482', mancha: '#A87652' })],
    ],
    composicion: { tapar: .14 },
    adornos: ['acacia', 'jirafa', 'farolDesierto'],
  };
}

// ── Zanzíbar: Stone Town desde el mar. La Casa de las Maravillas (Beit al-Ajaib): bloque blanco de cuatro pisos de galerías con
// columnas de hierro y su torre del reloj, palmeras a los lados y un dhow de vela latina navegando delante, con su reflejo ──
FICHAS['Zanzíbar'] = {
  mundo: 'ISLA', nombre: 'Zanzíbar', pais: 'Tanzania', color: '#9CC6C4', paisaje: 'costa', suelo: 'costa', hora: 16, clima: 'bubbles', horizonte: 'dune',
  monumento: [
    [K.palmera({ x: 12, h: 66, lean: 5, ct: '#9A8068', cf: '#7E9E76' }), K.palmera({ x: 110, h: 58, lean: -5, ct: '#9A8068', cf: '#7E9E76' })],
    [K.casas({ x0: 2, defs: [{ w: 13, h: 30, c: '#E2D6C2' }, { w: 11, h: 24, c: '#D8CCB8' }], techo: 'plano', balcon: false, farolitos: false, cPersiana: '#8A9C98' }),
      K.casas({ x0: 98, defs: [{ w: 11, h: 26, c: '#D8CCB8' }, { w: 11, h: 32, c: '#E2D6C2' }], techo: 'plano', balcon: false, farolitos: false, cPersiana: '#8A9C98' })],
    [K.veranda({ x0: 20, x1: 100, y0: 56, pisos: 3, c: '#ECE4D4', cSombra: '#8E9690', oSombra: .5, col: 16, wCol: 1.3 })],
    [K.torreReloj({ x: 60, w: 14, top: 26, c: '#E8E0D0', techo: 'plano', ventanas: true, yReloj: 40 })], // la torre del reloj sale de la fachada, al centro
  ],
  cAgua: '#A2CCCA',
  composicion: { tapar: .2, laterales: 1.25, aguaAlto: .95, enAgua: ({ y0 }) => {
    const wl = y0 + 9, b = K.dhow({ x: 86, y: wl, s: .5, c: '#8E6A50', vela: '#E8DECA' });
    return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M66 ${f1(wl + 2)} h12 M90 ${f1(wl + 3.6)} h12 M30 ${f1(wl + 1)} h10`, '#E8F4F0', 1, ' opacity=".9"') }; } },
  adornos: ['palmeraTropical', 'estrella', 'farolTiki'],
};

// ═════════════ Nuevas: ruta overland Ciudad del Cabo → Namibia → Cataratas Victoria ═════════════

// ── Sossusvlei: Deadvlei al amanecer. La gran duna roja (Big Daddy) con la cresta filosa en S, una cara al sol y la otra en sombra;
// detrás dunas más pálidas y delante los árboles muertos de acacia sobre la salina blanca. Solo: la salina es el suelo mismo
// (paleta: suelo claro de arcilla), sin lomas delante: en Deadvlei la duna sube directo desde la salina ──
FICHAS['Sossusvlei'] = {
  mundo: 'DUNAS', nombre: 'Sossusvlei', pais: 'Namibia', color: '#D8BCA4', paisaje: 'desierto', hora: 9, clima: 'sand', horizonte: 'dune',
  paleta: { around: '#E6DCCB', ground: '#EDE4D4', hill: '#D2C4AE' },
  monumento: [
    [K.duna({ x0: 0, x1: 84, xc: 56, top: 60, c: '#DEA684', seed: 1 }), K.duna({ x0: 64, x1: 120, xc: 98, top: 58, c: '#DEA684', seed: 2 })],
    [K.duna({ x0: 4, x1: 118, xc: 82, top: 32, c: '#D6885A', sombra: '#A86450', seed: 3 })],
    [K.arbolSeco({ x: 28, h: 46, c: '#6E5852', seed: 1 }), K.arbolSeco({ x: 76, h: 34, c: '#725C56', seed: 2, abre: .85 }), K.arbolSeco({ x: 104, h: 24, c: '#76605A', seed: 3 })],
  ],
  composicion: { solo: true, tamano: 1.08 },
  adornos: ['duna', 'rocaArena', 'farolDesierto'],
};

// ── Swakopmund: la costa del Atlántico donde el Namib llega al mar. El faro blanco de punta roja (1902), la torre del Woermannhaus
// y las casas coloniales alemanas de hastial, palmeras; delante el Atlántico frío y gris-verde ──
{ const casa = (x, w, h, c, tc = '#B48A78') => K.casas({ x0: x, defs: [{ w, h, c }], techo: 'gablete', cTecho: tc, balcon: false, farolitos: false, cPersiana: '#8A9AA4' });
  FICHAS['Swakopmund'] = {
    mundo: 'COSTA', nombre: 'Swakopmund', pais: 'Namibia', color: '#B4C2C4', paisaje: 'costa', suelo: 'costa', hora: 11, clima: 'bubbles', horizonte: 'dune',
    monumento: [
      [K.torreReloj({ x: 26, w: 11, top: 32, c: '#E2D2B4', techo: 'pira', cTecho: '#A88474', reloj: false })],
      [casa(4, 16, 40, '#E6D8BC'), casa(32, 20, 34, '#DCCCB4', '#A07C6C'), K.faro({ x: 72, w: 14, top: 12, c: '#EEE8DE', banda: '#C08070', bandas: [[0, .1]] }),
        K.palmera({ x: 98, h: 50, lean: -4, ct: '#9A8068', cf: '#869E7A' }), casa(104, 14, 26, '#E2D4BC')],
    ],
    cAgua: '#A8C0C0',
    composicion: { tapar: .18, laterales: 1.1, aguaAlto: .6 },
    adornos: ['palmera', 'velero', 'farolMediterraneo'],
  };
}

// ── Cataratas Victoria (Mosi-oa-Tunya, "el humo que truena"): la pared de basalto con las cortinas de agua separadas por
// promontorios, selva en el borde y la columna de bruma que sube del cañón con un arco iris tenue ──
{ const bruma = K.nube({ x0: 14, x1: 106, y: 108, h: 13, c: '#ECEEEA', seed: 7, jorobas: 7 });
  bruma.d += Ln('M22 104 Q60 56 98 104', '#D8B8A8', 1.4, ' opacity=".45"') + Ln('M25 104 Q60 60 95 104', '#D8D4A8', 1.4, ' opacity=".45"') + Ln('M28 104 Q60 64 92 104', '#A8C4C8', 1.4, ' opacity=".4"');
  FICHAS['Cataratas Victoria'] = {
    mundo: 'CATARATAS', nombre: 'Cataratas Victoria', pais: 'Zimbabue', color: '#9DB89A', paisaje: 'selva', hora: 13, clima: 'leaves', horizonte: 'dune',
    monumento: [
      [K.cascada({ x0: 0, x1: 120, top: 48, c: '#A89A8C', agua: '#E6ECEC', veg: '#86A276', cortinas: [[24, 52], [58, 82], [88, 98]], seed: 1, laderas: .19 })],
      [bruma],
    ],
    composicion: { tapar: .2, tamano: .84 },
    adornos: ['liana', 'helecho', 'farolSelva'],
  };
}

// ── Estambul: Santa Sofía desde el Cuerno de Oro. Cúpula central chata de plomo sobre su tambor de ventanas, dos semicúpulas
// a los costados, cupulitas en las esquinas, el cuerpo de piedra rosada con dos pisos de arcos y cuatro minaretes "lápiz"
// (los dos de afuera más altos y atrás). Delante, el agua del Bósforo. Rosa empolvado, no ladrillo: integrado con la bruma ──
{ const piedra = '#D6B4A4', piedra2 = '#CDA898', plomo = '#9AA4B2', blanco = '#E4D8CC';
  FICHAS['Estambul'] = {
    mundo: 'CÚPULAS', nombre: 'Estambul', pais: 'Turquía', color: '#C4AA9C', paisaje: 'costa', hora: 15.5, clima: 'leaves',
    monumento: [
      [K.minarete({ x: 9, w: 5, top: 12, c: blanco, cTecho: plomo, balcones: 2 }), K.minarete({ x: 111, w: 5, top: 12, c: blanco, cTecho: plomo, balcones: 2 })],
      [K.cupula({ x: 36, y: 62, w: 30, tipo: 'semi', c: plomo, costillas: 4, linterna: false }), K.cupula({ x: 84, y: 62, w: 30, tipo: 'semi', c: plomo, costillas: 4, linterna: false }),
        K.cupula({ x: 60, y: 46, w: 46, tipo: 'semi', c: plomo, tambor: 8, cTambor: piedra2, costillas: 8 })],
      [K.fachada({ x0: 18, x1: 102, y0: 64, c: piedra, pisos: [{ tipo: 'arcos', n: 9 }, { tipo: 'arcos', n: 7 }], sombra: .2 })],
      [K.cupula({ x: 26, y: 64, w: 13, tipo: 'semi', c: plomo, costillas: 3 }), K.cupula({ x: 94, y: 64, w: 13, tipo: 'semi', c: plomo, costillas: 3 }),
        K.minarete({ x: 19, w: 4.4, top: 26, c: blanco, cTecho: plomo, balcones: 1 }), K.minarete({ x: 101, w: 4.4, top: 26, c: blanco, cTecho: plomo, balcones: 1 })],
    ],
    cAgua: '#A8BCC4',
    composicion: { tapar: .26 },
    adornos: ['cipres', 'columna', 'farolMediterraneo'],
  };
}

// ── Marrakech: la Kutubía al atardecer, alta y rojiza, con su linterna y el yamur dorado; a los costados palmeras y la muralla de
// tierra de la medina con sus almenas, y detrás las sierras del fondo de la escena. Rojo de tierra apagado, no ladrillo vivo ──
{ const tierra = '#C9906C', tierra2 = '#BC8462';
  FICHAS['Marrakech'] = {
    mundo: 'ZOCO', nombre: 'Marrakech', pais: 'Marruecos', color: '#D4A27C', paisaje: 'desierto', hora: 16.5, clima: 'leaves',
    monumento: [
      [K.palmera({ x: 24, h: 58, lean: 4, ct: '#9A7A5A', cf: '#7E9A6C' }), K.palmera({ x: 98, h: 54, lean: -5, ct: '#9A7A5A', cf: '#7E9A6C' }), K.palmera({ x: 86, h: 42, lean: 4, ct: '#9A7A5A', cf: '#86A274' })],
      [K.alminar({ x: 58, w: 26, top: 10, c: tierra, cFriso: '#7EA294', cOro: '#D2AA58' })],
      [K.muro({ x0: 4, x1: 116, y: 86, c: tierra2, pilastras: 6, arcos: [{ x: 30, w: 10, h: 18 }, { x: 88, w: 10, h: 18 }] })],
    ],
    composicion: { tapar: .2 },
    adornos: ['palmera', 'rocaArena', 'farolDesierto'],
  };
}

// ── Río de Janeiro: el Pan de Azúcar desde la bahía de Botafogo. El domo de granito alto e inclinado, el Morro da Urca más bajo
// y verde a su izquierda, el teleférico colgando entre las dos cumbres y detrás el pico del Corcovado, pálido y SIN estatua
// (la estatua tiene derechos de imagen: el pico se lee solo). Delante el agua de la bahía con un velero ──
{ const roca = '#B6ACAA', roca2 = '#ACA6A8', verde = '#7E9E78';
  const corcovado = (() => { const c = '#B4C2C2', T = K.tonos(c);
    const s = 'M0 118 C3 98 9 76 15 58 Q19 46 22 43 Q25 45 28 53 C34 68 46 80 60 88 L62 118Z';
    const d = P('M22.5 43.5 Q25 45 28 53 C34 68 46 80 60 88 L62 118 L40 118 Q32 84 22.5 43.5Z', T.som, ' opacity=".4"')
      + P('M0 118 C2 106 4 96 7 86 Q20 90 32 84 C42 88 52 92 61 96 L62 118Z', K.mix(verde, c, .45), ' opacity=".7"')
      + Ln('M8 84 Q12 64 19 48', T.luz, 1.1, ' opacity=".8"');
    return { f: P(s, c), d, box: [0, 42, 62, 118] }; })();
  FICHAS['Río de Janeiro'] = {
    mundo: 'COSTA', nombre: 'Río de Janeiro', pais: 'Brasil', color: '#9CC2BE', paisaje: 'costa', hora: 15, clima: 'bubbles', horizonte: 'peak',
    monumento: [
      [corcovado],
      [K.morro({ x: 38, w: 21, top: 66, lean: 2, c: roca2, veg: verde, verde: .6, seed: 2 })],
      [K.morro({ x: 84, w: 28, top: 26, lean: 4, c: roca, veg: verde, verde: .24, seed: 3 })],
      [K.teleferico({ a: [40, 66.2], b: [86, 26.4], comba: 5, t: .42 })],
    ],
    cAgua: '#A4C8C8',
    composicion: { tapar: .2, laterales: 1.1, enAgua: ({ y0 }) => {
      const wl = y0 + 8, x = 60, hull = `M${x - 5} ${f1(wl)} L${x + 6} ${f1(wl)} L${x + 4} ${f1(wl + 2)} L${x - 3.6} ${f1(wl + 2)}Z`,
        vela = `M${x} ${f1(wl - .5)} L${x} ${f1(wl - 12)} L${x + 5.4} ${f1(wl - .8)}Z M${x - .6} ${f1(wl - 1)} L${x - .6} ${f1(wl - 9)} L${x - 4.4} ${f1(wl - 1)}Z`;
      const b = P(hull, '#8E7A6E') + P(vela, '#F0EADF');
      return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl + 4)}) scale(1 -1)">${b}</g>`, f: b, d: Ln(`M${x} ${f1(wl - 12)} V${f1(wl)}`, '#6E6264', .5) + Ln(`M40 ${f1(wl + 3)} h10 M74 ${f1(wl + 4)} h12`, '#EAF4F2', 1, ' opacity=".9"') }; } },
    adornos: ['palmeraTropical', 'sombrilla', 'farolTiki'],
  };
}

// ── Salto Ángel (Kerepakupai Merú): el Auyán-tepui, una meseta de arenisca rosada de paredes a plomo, con el hilo de agua más alto
// del mundo cayendo del borde y deshaciéndose en bruma antes de tocar la selva. Detrás, otro tepui más pálido; delante, la selva ──
FICHAS['Salto Ángel'] = {
  mundo: 'SELVA', nombre: 'Salto Ángel', pais: 'Venezuela', color: '#8EB486', paisaje: 'selva', hora: 10, clima: 'leaves', horizonte: 'peak',
  monumento: [
    [K.tepui({ x0: 0, x1: 62, xa: 10, xb: 44, top: 58, pie: 84, c: '#BEB6B4', veg: '#9AB492', seed: 4, bloques: 4 })],
    [K.tepui({ x0: 8, x1: 120, xa: 30, xb: 102, top: 32, pie: 82, c: '#AE9890', veg: '#7E9E70', muesca: 58, seed: 6, bloques: 7 })],
    [K.chorro({ x: 58, top: 37, fin: 88, w: 1.6, deriva: 2.4, seed: 2 })],
    [K.nube({ x0: 36, x1: 86, y: 94, h: 9, c: '#EEF0EC', seed: 5, jorobas: 6 })],
    [K.macizo({ x0: 0, x1: 120, alto: 24, c: '#7EA270', ondas: 9, seed: 3 })],
  ],
  composicion: { tapar: .22, tamano: .8, laterales: 1.25 },
  adornos: ['liana', 'monstera', 'farolSelva'],
};

// ── Montevideo: el Palacio Salvo sobre la plaza Independencia. Bloque ancho de oficinas, la torre que se angosta en dos
// cuerpos y el remate con su cúpula-faro; delante la Rambla y el Río de la Plata, color dulce de leche ──
{ const piedra = '#D6CAB2', piedra2 = '#CFC2A8';
  FICHAS['Montevideo'] = {
    mundo: 'RAMBLA', nombre: 'Montevideo', pais: 'Uruguay', color: '#A9C0D2', paisaje: 'costa', suelo: 'ciudad', hora: 17, clima: 'leaves', horizonte: 'city',
    monumento: [
      [K.torreReloj({ x: 60, w: 15, top: 19, c: luz(piedra, .04), cTecho: '#A89C86', techo: 'cupula', reloj: false })], // top ≥ 19: la cúpula y su remate entran en la lámina (con 0 se cortaban)
      [K.fachada({ x0: 46, x1: 74, y0: 48, c: piedra2, pisos: Array.from({ length: 5 }, () => ({ tipo: 'ventanas', n: 4 })), sombra: .26 }),
        K.torreReloj({ x: 46, w: 7, top: 40, c: piedra2, cTecho: '#A89C86', techo: 'cupula', reloj: false, ventanas: false }),
        K.torreReloj({ x: 74, w: 7, top: 40, c: piedra2, cTecho: '#A89C86', techo: 'cupula', reloj: false, ventanas: false })],
      [K.fachada({ x0: 28, x1: 92, y0: 76, c: piedra, pisos: [{ tipo: 'ventanas', n: 8 }, { tipo: 'ventanas', n: 8 }, { tipo: 'ventanas', n: 8 }, { tipo: 'arcos', n: 8 }], sombra: .2 }),
        K.hastial({ x: 60, y: 74, w: 14, h: 5, c: luz(piedra, .1), marco: '#B4A88E', oro: '#C9A65A' })],
    ],
    cAgua: '#C2B392',
    composicion: { solo: true }, // sólo la silueta del Palacio Salvo: nada delante (ni lomas ni edificios)
    adornos: ['castano', 'quiosco', 'farolEuropeo'],
  };
}

// ── Cartagena: la Torre del Reloj, puerta amarilla de tres arcos en la muralla con su torre de campana encima; detrás, casas
// coloniales de colores con balcones de madera; delante la muralla de piedra coralina ──
{ const am = '#E6BF62', casasC = ['#E2876C', '#6FA6C4', '#EEB458', '#C97CA0', '#8DBA8A'];
  const casa = (x0, defs) => K.casas({ x0, techo: 'plano', cPersiana: '#7A5A44', farolitos: ['#E0B050', '#E0B050'], defs: defs.map(([w, h, i]) => ({ w, h, c: casasC[i], pisos: 2 })) });
  FICHAS['Cartagena'] = {
    mundo: 'MURALLA', nombre: 'Cartagena', pais: 'Colombia', color: '#E9C98E', paisaje: 'costa', suelo: 'pueblo', hora: 16, clima: 'bubbles',
    monumento: [
      [casa(0, [[20, 52, 0], [18, 46, 1]]), casa(82, [[18, 48, 2], [20, 54, 3]])],
      [K.torreReloj({ x: 60, w: 18, top: 10, c: am, cTecho: '#D49A46', techo: 'cupula' })],
      [K.fachada({ x0: 40, x1: 80, y0: 62, c: am, pisos: [{ tipo: 'puertas', n: 3 }], sombra: .2 }), K.hastial({ x: 60, y: 60, w: 20, h: 6, c: luz(am, .12), marco: '#C99A46', oro: '#B8463A' })],
      [K.muro({ x0: 0, x1: 40, y: 92, c: '#C9B790', piedra: true, talud: 3, seed: 3 }), K.muro({ x0: 80, x1: 120, y: 92, c: '#C9B790', piedra: true, talud: 3, seed: 5 })],
    ],
    cAgua: '#98C8C4',
    composicion: { tapar: .18 },
    adornos: ['palmeraTropical', 'arbustoTropical', 'farolEuropeo'],
  };
}

const machu = { pico(d, box, c, veg, verde) { // pico de laderas a plomo: roca gris arriba, manto de selva que sube por las laderas, luz a la izquierda
  const T = K.tonos(c), [x0, y0, x1, y1] = box, yv = y1 - (y1 - y0) * verde, id = 'hp' + Math.round(x0 * 7 + y0);
  let g = P(`M${x0 - 2} ${y1} L${x0 - 2} ${yv + 4} Q${(x0 + x1) / 2 - 8} ${yv - 8} ${(x0 + x1) / 2} ${yv - 2} Q${(x0 + x1) / 2 + 10} ${yv + 4} ${x1 + 2} ${yv - 6} L${x1 + 2} ${y1}Z`, veg)
    + P(`M${(x0 + x1) / 2 + 4} ${y0} L${x1 + 2} ${y0} L${x1 + 2} ${y1} L${(x0 + x1) / 2 + 14} ${y1}Z`, T.som, ' opacity=".35"');
  for (let i = 0; i < 6; i++) { const xx = x0 + (x1 - x0) * (.3 + i * .08), yy = y0 + (y1 - y0) * (.12 + (i % 3) * .1); g += Ln(`M${f1(xx)} ${f1(yy)} q1 8 -.6 ${f1(10 + i)}`, T.osc, .7, ' opacity=".4"'); }
  for (let i = 0; i < 7; i++) { const xx = x0 + (x1 - x0) * (.18 + i * .11), yy = yv + 6 + (i % 3) * 7; g += P(`M${f1(xx)} ${f1(yy + 3)} q2.2 -5 4.6 0Z`, K.tonos(veg).luz, ' opacity=".55"'); }
  return { f: P(d, c), d: `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${g}</g>`, box }; } };

// ── Machu Picchu: el Huayna Picchu, pico de laderas a plomo con selva, y otro cerro pálido detrás; delante la
// ciudadela: andenes en escalera y casitas de piedra sin techo con sus hastiales ──
FICHAS['Machu Picchu'] = {
  mundo: 'ANDES', nombre: 'Machu Picchu', pais: 'Perú', color: '#A8C8B0', paisaje: 'montana', hora: 9, clima: 'leaves', horizonte: 'peak',
  monumento: [
    [machu.pico('M60 118 C70 96 82 70 92 52 Q98 42 102 40 Q107 42 112 54 C118 72 124 96 128 118Z', [60, 40, 128, 118], '#B4C6B6', '#A2BC9E', .7)],
    [machu.pico('M30 118 C38 98 48 70 58 44 Q62 30 66 20 Q69 12 72 13 Q75 15 78 24 Q81 34 84 44 C90 66 98 94 106 118Z', [30, 12, 106, 118], '#8E9C8A', '#6E9660', .72)],
    [K.macizo({ x0: 0, x1: 120, alto: 40, c: '#86AA70', ondas: 4, seed: 6 })],
    [K.andenes({ x0: 0, x1: 66, n: 5, alto: 6.4, paso: 8, c: '#BDB19C', veg: '#8DB070', seed: 2 }),
      K.ruinas({ base: 92, defs: [{ x: 64, w: 16, h: 11, gablete: true }, { x: 82, w: 22, h: 9 }, { x: 106, w: 13, h: 12, gablete: true }], c: '#C6BAA4', seed: 3 })],
  ],
  composicion: { tapar: .18 },
  adornos: ['pino', 'llama', 'farolMontana'],
};

// ── Reikiavik: la Hallgrímskirkja, iglesia de hormigón que imita columnas de basalto bajando en escalera a los dos lados de
// la torre; delante, casitas de chapa de colores con techos a dos aguas; nieve y frío ──
{ const hormigon = '#C9C6BE', T = K.tonos(hormigon);
  const iglesia = (() => { const cx = 60, base = 118, cols = [[4, 34], [4, 42], [4, 52], [4, 62], [4, 72]];
    let s = `M${cx - 7} ${base} L${cx - 7} 26 L${cx - 2} 10 L${cx} 2 L${cx + 2} 10 L${cx + 7} 26 L${cx + 7} ${base}Z`, d = '';
    [-1, 1].forEach(sg => { let x = cx + sg * 7; cols.forEach(([w, top]) => { const x2 = x + sg * w; s += ` M${f1(Math.min(x, x2))} ${base} L${f1(Math.min(x, x2))} ${top} L${f1(Math.max(x, x2))} ${top} L${f1(Math.max(x, x2))} ${base}Z`;
      d += Ln(`M${f1(x2)} ${top + 1} V${base}`, T.osc, .7, ' opacity=".45"') + R(Math.min(x, x2), top, w, 1.2, T.luz, ' opacity=".8"'); x = x2; }); });
    d += R(cx + 1, 10, 6, 108, T.som, ' opacity=".35"') + R(cx + 7, 34, 20, 84, T.som, ' opacity=".18"')
      + `<circle cx="${cx}" cy="32" r="3" fill="${T.osc}"/><circle cx="${cx}" cy="32" r="2.2" fill="#F2EFE8"/>` + Ln(`M${cx} 32 v-1.6 M${cx} 32 h1.2`, '#4E4A52', .5)
      + [44, 54, 64].map(y => R(cx - 2, y, 4, 6, T.osc, ' opacity=".7"')).join('') + P(`M${cx - 4} 118 L${cx - 4} 104 Q${cx} 98 ${cx + 4} 104 L${cx + 4} 118Z`, T.osc, ' opacity=".7"')
      + Ln(`M${cx} 2 V-3 M${cx - 1.6} -1.4 H${cx + 1.6}`, '#8A8680', .7);
    return { f: P(s, hormigon), d, box: [cx - 27, -3, cx + 27, base] }; })();
  const casa = (x0, defs) => K.casas({ x0, techo: 'gablete', cPersiana: '#F2EEE6', farolitos: ['#F2D07A', '#F2D07A'], defs: defs.map(([w, h, c, ct]) => ({ w, h, c, cTecho: ct, pisos: 1 })) });
  FICHAS['Reikiavik'] = {
    mundo: 'HIELO', nombre: 'Reikiavik', pais: 'Islandia', color: '#B4CAD8', paisaje: 'nieve', hora: 11, clima: 'snow', horizonte: 'peak',
    monumento: [
      [iglesia],
      [casa(2, [[16, 28, '#C9503C', '#4E5A66'], [14, 22, '#E6B84A', '#4E5A66']]), casa(88, [[14, 24, '#5E8FB4', '#3E4650'], [16, 30, '#7FAE8A', '#4E5A66']])],
    ],
    composicion: { tapar: .25, tamano: .9 },
    adornos: ['pinoNevado', 'rocaLava', 'farolNieve'],
  };
}

// ── Edimburgo: el castillo sobre su peñón de basalto. Roca oscura de paredes a plomo a la izquierda y ladera verde a la
// derecha; arriba, la muralla de sillares con talud, la torre del homenaje y las casas de piedra con techos de pizarra ──
{ const piedra = '#B4AEA2', piz = '#5E6470';
  const penon = (() => { const s = 'M2 118 C6 104 10 92 14 80 Q18 72 26 70 L96 68 Q104 70 110 80 C114 92 118 106 120 118Z', T = K.tonos('#6E7A70');
    const d = P('M60 69 L96 68 Q104 70 110 80 C114 92 118 106 120 118 L70 118 Q66 92 60 69Z', '#7E9A6E', ' opacity=".85"')
      + [[16, 84], [22, 96], [30, 80], [40, 92], [50, 76]].map(([x, y]) => Ln(`M${x} ${y} l2 14`, T.osc, .8, ' opacity=".5"')).join('')
      + Ln('M14 80 Q18 72 26 70', T.luz, 1.2, ' opacity=".7"');
    return { f: P(s, '#6E7A70'), d, box: [2, 68, 120, 118] }; })();
  FICHAS['Edimburgo'] = {
    mundo: 'CASTILLO', nombre: 'Edimburgo', pais: 'Escocia', color: '#A8BCB2', paisaje: 'montana', hora: 13, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [K.casas({ x0: 30, techo: 'gablete', cTecho: piz, cPersiana: '#5E6470', farolitos: ['#E0C070', '#E0C070'], defs: [{ w: 18, h: 30, c: piedra, pisos: 2, farol: false }, { w: 22, h: 24, c: K.mix(piedra, '#8E887C', .3), pisos: 2, farol: false }, { w: 16, h: 32, c: piedra, pisos: 2, farol: false }], base: 72, puertas: false }),
        K.torreReloj({ x: 96, w: 13, top: 22, base: 72, c: K.mix(piedra, '#8E887C', .2), techo: 'plano', reloj: false })],
      [penon],
      [K.muro({ x0: 18, x1: 104, y: 60, base: 74, c: piedra, piedra: true, talud: 2, seed: 6 })],
    ],
    composicion: { tapar: .18, tamano: .92 },
    adornos: ['pino', 'rocaGris', 'farolEuropeo'],
  };
}

// ── Lisboa: la Torre de Belém sobre el Tajo. Baluarte bajo con arcos y almenas, la torre manuelina de piedra clara con sus
// balcones y garitas de cúpula en las esquinas; delante el agua del río con un velero ──
{ const piedra = '#E6D9BE', cup = '#CFC2A4';
  FICHAS['Lisboa'] = {
    mundo: 'COSTA', nombre: 'Lisboa', pais: 'Portugal', color: '#9CC6DA', paisaje: 'costa', hora: 15, clima: 'bubbles',
    monumento: [
      [K.fachada({ x0: 44, x1: 76, y0: 26, c: piedra, pisos: [{ tipo: 'arcos', n: 2 }, { tipo: 'ventanas', n: 3 }, { tipo: 'arcos', n: 3 }, { tipo: 'ventanas', n: 3 }, { tipo: 'ventanas', n: 3 }], sombra: .24 }),
        K.torreReloj({ x: 44, w: 6, top: 14, base: 30, c: piedra, cTecho: cup, techo: 'cupula', reloj: false, ventanas: false }),
        K.torreReloj({ x: 76, w: 6, top: 14, base: 30, c: piedra, cTecho: cup, techo: 'cupula', reloj: false, ventanas: false })],
      [K.fachada({ x0: 24, x1: 96, y0: 80, c: luz(piedra, .04), pisos: [{ tipo: 'arcos', n: 9 }], sombra: .2 }),
        K.torreReloj({ x: 24, w: 7, top: 68, base: 84, c: piedra, cTecho: cup, techo: 'cupula', reloj: false, ventanas: false }),
        K.torreReloj({ x: 96, w: 7, top: 68, base: 84, c: piedra, cTecho: cup, techo: 'cupula', reloj: false, ventanas: false })],
    ],
    cAgua: '#8FBFD2',
    composicion: { tapar: .22, tamano: .92 },
    adornos: ['pinoParasol', 'velero', 'farolMediterraneo'],
  };
}

// ── Amán: la Ciudadela sobre su colina, con las dos columnas que quedan del Templo de Hércules y la cúpula del palacio omeya;
// en la ladera, las casas cúbicas de piedra blanca con sus tanques de agua en las azoteas ──
{ const caliza = '#E4D4B2', Tc = K.tonos(caliza), cerro = '#CFB07E';
  const columnas = (() => { let f = '', d = '';
    [[64, 6], [78, 10]].forEach(([x, top]) => { const w = 7;
      f += R(x - w / 2, top + 4, w, 62 - top - 4, caliza) + R(x - w / 2 - 1.6, top, w + 3.2, 4.4, caliza) + R(x - w / 2 - 1.2, 60, w + 2.4, 3, caliza);
      for (let k = 1; k < 3; k++) d += Ln(`M${f1(x - w / 2 + k * w / 3)} ${top + 5} V60`, Tc.som, .6, ' opacity=".6"');
      d += R(x + w * .15, top + 4, w * .35, 56 - top, Tc.som, ' opacity=".35"') + R(x - w / 2 - 1.6, top + 3.2, w + 3.2, 1, Tc.osc, ' opacity=".4"');
      for (let y = top + 14; y < 58; y += 11) d += Ln(`M${f1(x - w / 2)} ${y} h${w}`, Tc.osc, .5, ' opacity=".4"'); });
    f += P('M58 10 L86 12 L86 16 L60 15Z', caliza); d += Ln('M58 13.2 L86 15', Tc.osc, .5, ' opacity=".5"');
    return { f, d, box: [56, 6, 88, 63] }; })();
  const casas = (() => { let f = '', i = 0;
    [[100, 6, 112], [92, 4, 116], [84, 2, 118]].forEach(([y, x0, x1]) => { for (let x = x0; x < x1 - 4; i++) { const w = 9 + (i * 7) % 5, top = y - ((i * 5) % 3) * 2.2, c = K.mix(caliza, ['#F2EBDD', '#E2D4BA', '#EDE3CF'][i % 3], .5);
      f += R(x, top, w - .6, 118 - top, c) + R(x + w * .2, top + 3, 2.2, 2.6, '#7A6E62') + R(x + w * .55, top + 3, 2.2, 2.6, '#7A6E62') + R(x + w - 3, top, 2.4, 118 - top, K.tonos(c).som, ' opacity=".4"')
        + (i % 3 === 0 ? `<ellipse cx="${f1(x + w * .45)}" cy="${f1(top - 1.6)}" rx="2.2" ry="1.4" fill="#5E6E80"/>` : ''); x += w; } });
    return f; })();
  const colina = 'M-2 118 Q8 96 26 82 Q44 70 60 64 L92 62 Q106 68 114 84 Q120 100 122 118Z';
  FICHAS['Amán'] = {
    mundo: 'CIUDADELA', nombre: 'Amán', pais: 'Jordania', color: '#E2C8A0', paisaje: 'desierto', hora: 16.5, clima: 'leaves', horizonte: 'dune',
    monumento: [
      [K.cupula({ x: 38, y: 66, w: 20, tipo: 'semi', c: '#C9B48E', tambor: 6, cTambor: caliza, linterna: false, costillas: 3 })],
      [columnas],
      [{ f: P(colina, cerro), d: `<clipPath id="amcol"><path d="${colina}"/></clipPath><g clip-path="url(#amcol)">${casas}</g>`, box: [-2, 62, 122, 118] }],
    ],
    composicion: { tapar: .2, tamano: .95 },
    adornos: ['palmera', 'rocaArena', 'farolDesierto'],
  };
}

// ── Petra: Al-Khazneh (el Tesoro) tallado en la pared de arenisca rosa, visto al salir del Siq. La peña de cumbre abombada con
// sus vetas, el nicho en sombra y, adentro, la fachada de dos pisos (columnas, puerta, frontón abajo; tholos con su urna entre
// dos medios frontones arriba). A los costados las paredes del Siq, más oscuras y en sombra, enmarcando ──
{ const roca = '#C48A74', fachadaC = '#E6BEA6', siq = '#A87666';
  FICHAS['Petra'] = {
    mundo: 'CAÑÓN', nombre: 'Petra', pais: 'Jordania', color: '#DCA488', paisaje: 'desierto', hora: 13, clima: 'sand', horizonte: 'peak',
    monumento: [
      [K.arenisca({ x0: 10, x1: 110, top: 8, c: roca, lobulos: 3, sombra: .25, seed: 2 })],
      [K.nicho({ x: 60, w: 62, top: 14, c: roca, o: .55 })],
      [K.tesoro({ x: 60, w: 52, top: 15, c: fachadaC })],
      [K.arenisca({ x0: 0, x1: 28, top: 10, c: siq, cara: 'der', lobulos: 2, caida: .32, sombra: .45, seed: 5 }),
        K.arenisca({ x0: 92, x1: 120, top: 16, c: shade(siq, .06), cara: 'izq', lobulos: 2, caida: .36, sombra: .3, seed: 7 })],
    ],
    composicion: { tapar: .2, escala: .8 },
    adornos: ['palmera', 'rocaArena', 'farolDesierto'],
  };
}

// ── Jaipur: el Hawa Mahal, el «palacio de los vientos». Fachada rosa de arenisca en pirámide escalonada de cinco pisos,
// llena de balconcitos (jharokhas) con cúpulas chiquitas y celosías; ribetes blancos. Delante, la calle de la ciudad rosa ──
{ const rosa = '#E09A82', blanco = '#F6E4D4', T = K.tonos(rosa);
  const hawa = (() => { const cx = 60, base = 118; let s = '', d = '';
    const pisos = [[48, 82], [42, 66], [34, 50], [24, 36], [14, 24]]; // [semiancho, y del techo]
    pisos.forEach(([hw, y], i) => { const yb = i === 0 ? base : pisos[i - 1][1]; s += ` M${cx - hw} ${yb} L${cx - hw} ${y} L${cx + hw} ${y} L${cx + hw} ${yb}Z`;
      d += R(cx - hw - 1, y - 1.6, hw * 2 + 2, 2.2, blanco); // cornisa blanca de cada piso
      const n = Math.max(2, Math.round(hw / 6)), cw = hw * 2 / n;
      for (let k = 0; k < n; k++) { const bx = cx - hw + k * cw + cw * .14, bw = cw * .72, top = y + 3, h = (yb - y) - 6;
        // balconcito saliente: cuerpo rosa claro con ventanita en arco, techito-cúpula arriba y ribete blanco
        d += R(bx, top + 3, bw, h - 3, K.mix(rosa, blanco, .22)) + P(`M${f1(bx - .6)} ${f1(top + 3.4)} Q${f1(bx + bw / 2)} ${f1(top - 1.6)} ${f1(bx + bw + .6)} ${f1(top + 3.4)}Z`, K.mix(rosa, '#C77A64', .3))
          + `<circle cx="${f1(bx + bw / 2)}" cy="${f1(top - 1.4)}" r=".7" fill="${blanco}"/>`
          + P(`M${f1(bx + bw * .25)} ${f1(top + h - 1)} L${f1(bx + bw * .25)} ${f1(top + 7)} Q${f1(bx + bw / 2)} ${f1(top + 4.4)} ${f1(bx + bw * .75)} ${f1(top + 7)} L${f1(bx + bw * .75)} ${f1(top + h - 1)}Z`, T.osc, ' opacity=".75"')
          + Ln(`M${f1(bx + bw / 2)} ${f1(top + 6)} V${f1(top + h - 1)}`, blanco, .4, ' opacity=".6"')
          + Ln(`M${f1(bx)} ${f1(top + 3)} V${f1(top + h)} M${f1(bx + bw)} ${f1(top + 3)} V${f1(top + h)}`, blanco, .6); } });
    // remate: tres cupulitas arriba y la punta central
    [[cx - 9, 24], [cx + 9, 24], [cx, 18]].forEach(([x, y], i) => { s += ` M${x - 3.4} ${y} Q${x} ${y - 7} ${x + 3.4} ${y}Z`; d += Ln(`M${x} ${y - 6} v-2.4`, blanco, .7); });
    s += ` M${cx - 4} 24 L${cx - 4} 18 L${cx + 4} 18 L${cx + 4} 24Z`;
    // sombra del lado derecho SIGUIENDO los escalones (antes era un rectángulo fijo que asomaba fuera de la fachada)
    d += P(pisos.map(([hw, y], i) => { const yb = i === 0 ? base : pisos[i - 1][1]; return hw > 12 ? `M${cx + 10} ${yb} L${cx + 10} ${y} L${cx + hw} ${y} L${cx + hw} ${yb}Z` : ''; }).join(' '), T.som, ' opacity=".2"');
    return { f: P(s, rosa), d, box: [cx - 49, 9, cx + 49, base] }; })();
  FICHAS['Jaipur'] = {
    mundo: 'CIUDAD ROSA', nombre: 'Jaipur', pais: 'India', color: '#E2A890', paisaje: 'ciudad', suelo: 'pueblo', hora: 16, clima: 'petals', horizonte: 'dune',
    monumento: [[hawa]],
    composicion: { tapar: .2, tamano: .95, edificios: false },
    adornos: ['palmera', 'anfora', 'farolDesierto'],
  };
}

// ═════════════════════════ Tanda 4: rutas India, Egipto, Vietnam, Marruecos y Nueva Zelanda; Iguazú, Praga, Viena ═════════════════════════

// ── Delhi: la Puerta de la India al atardecer. El arco de triunfo de arenisca clara con su gran arco CALADO (se ve el cielo), el
// zócalo de arenisca roja, el ático escalonado con la inscripción y el cuenco arriba; a los lados las hileras de ashokas (árbol
// columnar de las avenidas de Delhi) y el césped del Kartavya Path. Distinta de Agra (cúpula blanca) y Jaipur (fachada rosa) ──
{ const are = '#DCC4A2', roja = '#C99C8A', ash = '#8E9C70', ash2 = '#7E9064';
  const fila = (xs, h, c, s) => xs.map((x, i) => K.arbolColumna({ x, h: h + (i % 2) * 4, w: 4.4, c, seed: s + i }));
  FICHAS['Delhi'] = {
    mundo: 'PUERTA', nombre: 'Delhi', pais: 'India', color: '#BDB892', paisaje: 'desierto', suelo: 'pueblo', hora: 17, clima: 'leaves', horizonte: 'city',
    monumento: [
      [...fila([8, 22, 98, 112], 42, luz(ash, .25), 1), ...fila([55, 65], 46, luz(ash, .38), 5)], // los de atrás se ven por el arco
      [K.arcoTriunfal({ x: 60, w: 50, top: 8, c: are, cBase: roja })],
      [...fila([15, 105], 32, ash2, 9)],
    ],
    composicion: { tapar: .24, laterales: 1.2 },
    adornos: ['arbolUrbano', 'chhatri', 'farolPiedra'],
  };
}

// ── Luxor: el templo de Luxor sobre el Nilo. El pilono de dos torres en talud con la gola y los relieves del faraón, los dos colosos
// sentados de Ramsés a los lados de la puerta, el obelisco de granito rosado a la izquierda y, detrás a la derecha, la columnata de
// papiros de Amenhotep. Delante el Nilo con una faluca de vela blanca. Templo, no pirámides: distinto de El Cairo ──
{ const are = '#DCC29E', gra = '#D4AE9C';
  FICHAS['Luxor'] = {
    mundo: 'TEMPLOS', nombre: 'Luxor', pais: 'Egipto', color: '#D6B48E', paisaje: 'costa', suelo: 'desierto', hora: 16.5, clima: 'sand', horizonte: 'dune',
    monumento: [
      [K.columnata({ x0: 74, x1: 118, y: 46, n: 4, c: luz(are, .18) }), K.palmera({ x: 112, h: 44, lean: -4, ct: '#9A7A5A', cf: '#8CA070' })],
      [K.pilono({ x0: 4, x1: 94, top: 40, c: are })],
      [K.obelisco({ x: 16, w: 7, top: 14, c: gra }), K.coloso({ x: 33, h: 34, c: '#C8A88A' }), K.coloso({ x: 65, h: 34, c: '#C8A88A' })],
    ],
    cAgua: '#A8C4BC',
    composicion: { tapar: .14, aguaAlto: .7, enAgua: ({ y0 }) => {
      const wl = y0 + 8, b = K.dhow({ x: 92, y: wl, s: .42, c: '#8E6A50', vela: '#F0EADF', dir: -1 });
      return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M70 ${f1(wl + 2)} h12 M96 ${f1(wl + 3.4)} h10 M30 ${f1(wl + 1.6)} h10`, '#EEF4F0', 1, ' opacity=".9"') }; } },
    adornos: ['palmera', 'columna', 'farolDesierto'],
  };
}

// ── Ho Chi Minh: la catedral de Notre-Dame de Saigón, de ladrillo rojo de Toulouse: dos torres cuadradas con agujas de pizarra, el
// frontón con el reloj y el rosetón, tres portadas; detrás, pálida, la torre Bitexco con su helipuerto, y palmeras a los lados.
// Ladrillo empolvado, no rojo vivo. Distinta de Hanói (lago y torre de la Tortuga) y Hoi An (casas amarillas con farolitos) ──
{ const lad = '#CC9A86', piz = '#8E96A4', Tl = K.tonos(lad);
  const bitexco = (() => { const c = '#C6CCD2', T = K.tonos(c), x = 96; // torre de vidrio en forma de capullo de loto, con el helipuerto
    const s = `M${x - 7} 118 L${x - 6} 40 Q${x - 4} 22 ${x + 2} 12 L${x + 6} 30 Q${x + 7} 60 ${x + 6} 118Z M${x - 1} 32 L${x + 14} 30 L${x + 14} 32.6 L${x - 1} 34.4Z`;
    let d = P(`M${x + 1} 16 L${x + 6} 30 Q${x + 7} 60 ${x + 6} 118 L${x + 1} 118Z`, T.som, ' opacity=".4"');
    for (let y = 42; y < 116; y += 4) d += Ln(`M${x - 6} ${y} H${x + 6}`, T.lin, .4, ' opacity=".45"');
    return { f: P(s, c), d, box: [x - 7, 12, x + 14, 118] }; })();
  const torres = [[2, 18, 66, '#CCD0D2'], [18, 30, 76, '#C4C8CC'], [104, 118, 70, '#CCD0D2']].map(([x0, x1, y0, c]) => K.fachada({ x0, x1, y0, c, pisos: Array.from({ length: Math.round((118 - y0) / 8) }, () => ({ tipo: 'ventanas', n: Math.round((x1 - x0) / 4) })), sombra: .2 }));
  const rosa = { f: '', d: K.C(60, 66, 5.4, Tl.luz) + K.C(60, 66, 4.4, '#8E7484') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => Ln(`M60 66 l${f1(Math.cos(i * .785) * 4.2)} ${f1(Math.sin(i * .785) * 4.2)}`, Tl.luz, .5)).join('') + K.C(60, 66, 1.2, Tl.luz)
    + K.C(60, 50.6, 3.2, '#F4ECE0') + Ln('M60 50.6 v-2.2 M60 50.6 h1.6', '#4E4652', .6), box: [54, 47, 66, 72] };
  FICHAS['Ho Chi Minh'] = {
    mundo: 'CATEDRAL', nombre: 'Ho Chi Minh', pais: 'Vietnam', color: '#C2B8A4', paisaje: 'ciudad', hora: 15.5, clima: 'petals', horizonte: 'city',
    monumento: [
      [...torres, bitexco],
      [K.torreReloj({ x: 38, w: 14, top: 30, c: lad, techo: 'aguja', cTecho: piz, reloj: false }), K.torreReloj({ x: 82, w: 14, top: 30, c: lad, techo: 'aguja', cTecho: piz, reloj: false }),
        K.fachada({ x0: 45, x1: 75, y0: 58, c: lad, pisos: [{ tipo: 'arcos', n: 3 }, { tipo: 'puertas', n: 3 }], sombra: .16 }), K.hastial({ x: 60, y: 58, w: 30, h: 12, c: luz(lad, .06), marco: '#B48270', oro: '#C9B08A' }), rosa],
      [K.palmera({ x: 12, h: 46, lean: 4, ct: '#9A8068', cf: '#7E9E76' }), K.palmera({ x: 110, h: 40, lean: -5, ct: '#9A8068', cf: '#7E9E76' })],
    ],
    composicion: { tapar: .2, solo: true }, // ciudad: nada delante (ni la hilera ni las lomas de perfiles de edificios)
    adornos: ['palmeraTropical', 'bici', 'farolPapel'],
  };
}

// ── Fez: la curtiembre Chouara vista desde las terrazas. Las piletas de tinte de colores (azafrán, amapola, índigo apagado, cal,
// henna) en filas que se alejan, la medina de casas cúbicas trepando la ladera con cueros secándose en las azoteas y techos de
// teja verde, el alminar de la Qarawiyyin y los cerros detrás. Distinta de Marrakech (Kutubía alta) y Chefchaouen (azul) ──
{ const cal = '#E4D4B6', tierra = '#D2B48E';
  const casas = (() => { let f = '', d = '', i = 0;
    [[72, 4, 116], [62, 10, 110], [52, 22, 98], [44, 34, 86]].reverse().forEach(([y, x0, x1]) => { for (let x = x0; x < x1 - 4; i++) { const w = 8 + (i * 7) % 5, top = y - ((i * 5) % 3) * 2.4, c = K.mix(cal, ['#EDE3CF', '#D8C2A0', '#E2CBA8', '#CDB496'][i % 4], .55), T = K.tonos(c);
      f += R(x, top, w - .5, 118 - top, c); d += R(x + w * .2, top + 3, 1.8, 2.4, '#7A6656') + (i % 2 ? R(x + w * .58, top + 3, 1.8, 2.4, '#7A6656') : '') + R(x + w - 2.6, top, 2.1, 118 - top, T.som, ' opacity=".4"') + R(x, top, w - .5, .8, T.luz);
      if (i % 4 === 1) d += P(`M${f1(x - .6)} ${f1(top + .4)} L${f1(x + w * .5)} ${f1(top - 3)} L${f1(x + w + .1)} ${f1(top + .4)}Z`, '#7E9E86'); // teja verde
      if (i % 3 === 0) d += R(x + 1.2, top - 1.2, 2.8, 1.6, '#C9A878') + R(x + 4.4, top - 1.2, 2.6, 1.6, '#D8BC8E'); // cueros secándose
      x += w; } });
    return { f, d, box: [4, 36, 116, 118] }; })();
  // casas de la medina a los dos lados de la curtiembre, más cerca: la terraza de piletas queda encajada entre los edificios (no es una bandeja suelta)
  const lados = (() => { let f = '', d = ''; [[0, 74, 9], [9, 82, 7], [104, 78, 8], [111, 70, 9]].forEach(([x, top, w], i) => { const c = K.mix(cal, ['#D8C2A0', '#E2CBA8'][i % 2], .5), T = K.tonos(c);
      f += R(x, top, w, 118 - top, c); d += R(x + w * .25, top + 4, 2, 2.6, '#7A6656') + R(x + w * .25, top + 12, 2, 2.6, '#7A6656') + R(x + w - 2.4, top, 2.2, 118 - top, T.som, ' opacity=".4"') + R(x, top, w, .8, T.luz)
        + (i === 2 ? P(`M${x - .6} ${top + .4} L${x + w / 2} ${top - 3.4} L${x + w + .6} ${top + .4}Z`, '#7E9E86') : R(x + 1, top - 1.2, 3, 1.6, '#C9A878')); });
    return { f, d, box: [0, 66, 120, 118] }; })();
  FICHAS['Fez'] = {
    mundo: 'MEDINA', nombre: 'Fez', pais: 'Marruecos', color: '#CDB894', paisaje: 'desierto', suelo: 'pueblo', hora: 11, clima: 'sand', horizonte: 'peak',
    monumento: [
      [K.macizo({ x0: 0, x1: 120, alto: 82, c: '#C8C4A0', ondas: 4, seed: 7 })],
      [K.alminar({ x: 84, w: 13, top: 24, c: '#D8C2A2', cFriso: '#7EA28C', cOro: '#CCAA5E' })],
      [casas],
      [K.curtiembre({ x0: 8, x1: 112, y0: 80, filas: 4, c: tierra, seed: 3 })],
      [lados],
    ],
    composicion: { tapar: .1, solo: true },
    adornos: ['olivo', 'puesto', 'farolDesierto'],
  };
}

// ── Merzouga: el Erg Chebbi al amanecer. La gran duna dorada-naranja con la cresta en S (al sol y en sombra), dunas más pálidas
// detrás y, sobre el lomo de la duna de adelante, la caravana de dromedarios con su guía de turbante; al pie, las jaimas del
// campamento. Arena dorada, sin árboles muertos: distinta de Sossusvlei ──
{ const loma = 'M0 118 Q4 106 14 96 Q22 91 34 90 Q56 88 76 94 Q98 100 108 106 Q116 110 120 118Z';
  const yl = x => 10 + (x < 34 ? 92 - 12 * Math.sin(x / 34 * Math.PI / 2) : x < 76 ? 80 + 4 * Math.pow((x - 56) / 22, 2) - (x < 56 ? 2 * (1 - (x - 34) / 22) : 0) : 84 + 8 * (x - 76) / 44);
  const frente = { f: P(loma, '#E0A868'), d: P('M34 90 Q56 88 76 94 Q98 100 108 106 Q116 110 120 118 L58 118 Q60 104 34 90Z', '#B87850', ' opacity=".35"') + Ln('M6 104 Q14 94 34 90', '#F4D4A4', 1.1, ' opacity=".8"')
    + Ln('M10 108 q8 -2 16 0 M18 114 q10 -2 20 0', '#C08A5A', .7, ' opacity=".5"'), box: [0, 88, 120, 118] };
  // la gran duna del Erg Chebbi: lomo largo y cóncavo a la izquierda, cumbre REDONDEADA y la cara de sotavento convexa; la cresta
  // baja en S y separa la cara al sol de la cara en sombra (con laderas curvas: no es una pirámide)
  const ergS = 'M0 118 C10 102 24 84 38 70 C50 58 58 44 68 36 Q76 30 84 35 C96 46 108 78 120 118Z';
  const erg = { f: P(ergS, '#E6A866'), d: `<clipPath id="ergc"><path d="${ergS}"/></clipPath><g clip-path="url(#ergc)">` + P('M76 31.5 C72 48 60 60 62 76 C64 92 82 104 90 118 L122 118 L122 30Z', '#B8724C', ' opacity=".5"')
    + Ln('M76 31.5 C72 48 60 60 62 76 C64 92 82 104 90 118', '#F6D6A6', 1.1, ' opacity=".9"')
    + [[20, 92], [30, 82], [40, 72], [46, 62], [28, 100]].map(([x, y]) => Ln(`M${x - 6} ${y} Q${x} ${y - 1.6} ${x + 6} ${y + .4}`, '#C48A58', .7, ' opacity=".5"')).join('')
    + [[86, 60], [96, 76], [82, 90]].map(([x, y]) => Ln(`M${x - 5} ${y} Q${x} ${y - 1.4} ${x + 5} ${y + .4}`, '#9A6046', .7, ' opacity=".4"')).join('') + '</g>', box: [0, 30, 120, 118] };
  const caravana = [[22, 1], [33, 1], [44, 0], [55, 1]].map(([x, j]) => K.camello({ x, base: yl(x) + .4, s: .52, c: '#8E6E54', jinete: j ? '#5E6A88' : null }));
  FICHAS['Merzouga'] = {
    mundo: 'ERG', nombre: 'Merzouga', pais: 'Marruecos', color: '#E2B884', paisaje: 'desierto', hora: 7.4, clima: 'sand', horizonte: 'dune',
    monumento: [
      [K.duna({ x0: 0, x1: 80, xc: 46, top: 58, c: '#EDCC9C', seed: 4 }), K.duna({ x0: 64, x1: 120, xc: 104, top: 62, c: '#EDCC9C', seed: 5 })],
      [erg],
      [frente],
      [...caravana, K.jaima({ x0: 84, x1: 104, base: 112, alto: 9, c: '#8A6A56', franja: '#C8A27C' }), K.jaima({ x0: 100, x1: 116, base: 116, alto: 7, c: '#7E6250', franja: '#C29A78' })],
    ],
    composicion: { tapar: .14 },
    adornos: ['palmera', 'duna', 'farolDesierto'],
  };
}

// ── Auckland: la Sky Tower sobre el puerto, la «ciudad de las velas». La torre de hormigón con la cápsula de miradores y la antena,
// unas pocas torres de vidrio altas y pálidas del centro detrás (no bloques chicos al pie: se leían como un castillo), el cono de
// Rangitoto en el golfo y veleros en el agua de Waitematā ──
{ const ed = [[40, 47, 60, 0], [64, 72, 48, 1], [74, 81, 58, 0], [84, 90, 68, 1]].map(([x0, x1, y0, bisel], i) => { // torres de oficinas: vidrio con pisos, una de techo en bisel
    const c = ['#C9D0D8', '#C2CAD3', '#CBD1D8', '#C5CCD4'][i], T = K.tonos(c), top = bisel ? `M${x0} ${y0 + 5} L${x1} ${y0}` : `M${x0} ${y0} L${x1} ${y0}`;
    let d = R(x1 - (x1 - x0) * .36, y0, (x1 - x0) * .36, 118 - y0, T.som, ' opacity=".4"');
    for (let y = y0 + 8; y < 116; y += 3.6) d += Ln(`M${x0 + .8} ${f1(y)} H${x1 - .8}`, T.lin, .45, ' opacity=".5"');
    return { f: P(`${top} L${x1} 118 L${x0} 118Z`, c), d, box: [x0, y0, x1, 118] }; });
  const rangitoto = { f: P('M0 118 L0 88 Q18 78 30 74 Q36 72 42 74 Q56 80 72 92 L74 118Z', '#B4C0C8'), d: P('M36 72.6 Q42 74 56 80 Q66 86 72 92 L74 118 L46 118 Q44 90 36 72.6Z', '#98A6B2', ' opacity=".4"'), box: [0, 72, 74, 118] };
  FICHAS['Auckland'] = {
    mundo: 'VELAS', nombre: 'Auckland', pais: 'Nueva Zelanda', color: '#9CBCCC', paisaje: 'costa', suelo: 'ciudad', hora: 14, clima: 'bubbles', horizonte: 'city',
    monumento: [
      [rangitoto],
      [...ed],
      [K.torreTV({ x: 56, top: 2, w: 8.4, c: '#DEDAD2' })],
    ],
    cAgua: '#9CC4CC',
    composicion: { tapar: .14, aguaAlto: .85, enAgua: ({ y0 }) => {
      const wl = y0 + 7, vela = (x, s, d = 1) => P(`M${f1(x - 5 * s)} ${f1(wl)} L${f1(x + 6 * s)} ${f1(wl)} L${f1(x + 4 * s)} ${f1(wl + 1.8 * s)} L${f1(x - 3.6 * s)} ${f1(wl + 1.8 * s)}Z`, '#7E7480')
        + P(`M${f1(x)} ${f1(wl - .5)} L${f1(x)} ${f1(wl - 13 * s)} L${f1(x + 6 * d * s)} ${f1(wl - .8)}Z M${f1(x - .6 * d)} ${f1(wl - 1)} L${f1(x - .6 * d)} ${f1(wl - 10 * s)} L${f1(x - 4.6 * d * s)} ${f1(wl - 1)}Z`, '#F2ECE2');
      const b = vela(24, 1) + vela(82, .8, -1) + vela(102, .62);
      return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl + 4)}) scale(1 -1)">${b}</g>`, f: b, d: Ln(`M14 ${f1(wl + 3)} h10 M64 ${f1(wl + 4)} h12 M92 ${f1(wl + 2.6)} h9`, '#EAF4F2', 1, ' opacity=".9"') }; } },
    adornos: ['palmera', 'velero', 'farolModerno'],
  };
}

// ── Queenstown: el lago Wakatipu bajo The Remarkables, la cordillera de esquisto oscuro con nieve en las cumbres y las canaletas;
// la orilla con los álamos dorados de otoño y el vapor TSS Earnslaw (1912) con su chimenea roja y el
// penacho de humo navegando en el lago. Montaña y lago: distinta de Reikiavik. Sin sierra pálida detrás: su borde crema le hacía un
// halo de hielo alrededor; las montañas del fondo de la escena ya dan la profundidad ──
{ const oro = '#D6B260', oro2 = '#C9A456';
  FICHAS['Queenstown'] = {
    mundo: 'LAGO', nombre: 'Queenstown', pais: 'Nueva Zelanda', color: '#9CB2C8', paisaje: 'costa', suelo: 'montana', hora: 15, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [K.cordillera({ x0: 0, x1: 120, top: 30, c: '#9A98AA', nieve: '#E6EAF0', picos: 9, baja: 15, seed: 5, perfil: 1.1 })],
      [K.macizo({ x0: 0, x1: 120, alto: 18, c: '#94A878', ondas: 6, seed: 4 }), ...[[6, 34], [14, 40], [22, 30], [100, 36], [108, 42], [116, 32]].map(([x, h], i) => K.arbolColumna({ x, h, w: 4.6, c: i % 2 ? oro : oro2, ct: '#7A6250', seed: 20 + i }))],
    ],
    cAgua: '#9CBCCC',
    composicion: { tapar: .12, aguaAlto: .95, enAgua: ({ y0 }) => {
      const wl = y0 + 9, b = K.vapor({ x: 62, y: wl, s: .62 });
      return { bajo: `<g opacity=".2" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M30 ${f1(wl + 2)} h12 M80 ${f1(wl + 3)} h12 M54 ${f1(wl + 4.4)} h10`, '#EAF2F4', 1, ' opacity=".9"') }; } },
    adornos: ['arbolOtono', 'arbustoNieve', 'farolMontana'],
  };
}

// ── Iguazú: la Garganta del Diablo. Herradura de MUCHOS saltos: al fondo la garganta, una cortina casi continua con el borde
// hundido al centro; a los lados los brazos de la herradura que se acercan, en dos escalones con su repisa de selva; la bruma que
// sube del fondo con el arco iris y la pasarela. Selva paranaense arriba. No es un hilo (Salto Ángel) ni una pared (Victoria) ──
{ const roca = '#A8887C', veg = '#7EA06C', veg2 = '#6E9460', agua = '#ECF2F0';
  const bruma = K.nube({ x0: 8, x1: 112, y: 118, h: 12, c: '#EEF0EC', seed: 9, jorobas: 9 });
  bruma.d += Ln('M30 104 Q60 52 90 104', '#D8B4A6', 1.6, ' opacity=".5"') + Ln('M33 104 Q60 56 87 104', '#DAD4A6', 1.6, ' opacity=".5"') + Ln('M36 104 Q60 60 84 104', '#A6C6CC', 1.6, ' opacity=".45"');
  const pasarela = { f: '', d: `<g stroke="${K.CREAM}" stroke-width="1.4" paint-order="stroke">${P('M0 104 L42 96 L42 97.6 L0 105.8Z', '#8E8478')}</g>`
    + Ln('M0 101 L42 93.4', '#8E8478', .6) + Array.from({ length: 9 }, (_, i) => Ln(`M${f1(i * 5)} ${f1(104 - i * .95)} v-3`, '#8E8478', .5)).join(''), box: [0, 93, 43, 106] };
  FICHAS['Iguazú'] = {
    mundo: 'CATARATAS', nombre: 'Iguazú', pais: 'Argentina', color: '#94B892', paisaje: 'selva', hora: 11, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [K.saltos({ x0: 8, x1: 112, top: 48, curva: 8, c: roca, veg, agua, laderas: [.08, .08], cortinas: [[18, 38], [40, 66], [68, 86], [88, 102]], seed: 1 })],
      [K.saltos({ x0: 0, x1: 46, top: 66, c: K.shade(roca, .04), veg: veg2, agua, laderas: [.5, .08], repisa: 90, cortinas: [[24, 30], [32, 37], [39, 42]], cortinas2: [[23, 32], [34, 42]], seed: 2 }),
        K.saltos({ x0: 76, x1: 120, top: 70, c: K.shade(roca, .04), veg: veg2, agua, laderas: [.08, .5], repisa: 93, cortinas: [[80, 85], [87, 92], [94, 97]], cortinas2: [[80, 88], [90, 97]], seed: 3 })],
      [bruma],
      [pasarela, K.macizo({ x0: 0, x1: 30, alto: 16, c: '#6E9460', ondas: 3, seed: 11 }), K.macizo({ x0: 92, x1: 120, alto: 14, c: '#6E9460', ondas: 3, seed: 12 })],
    ],
    composicion: { tapar: .26, tamano: .9, laterales: 1.4 },
    adornos: ['palmeraTropical', 'helecho', 'farolSelva'],
  };
}

// ── Praga: el Puente de Carlos con sus estatuas sobre el Moldava, la torre gótica del puente en la Ciudad Vieja (techo de pizarra
// empinado con sus agujas) y detrás, en lo alto, el Castillo con la catedral de San Vito: la torre con su cúpula verde y las dos
// agujas de la fachada. Piedra arenisca ennegrecida apagada ──
{ const are = '#C4B89E', cast = '#E6DCC6', piz = '#727888', cobre = '#8EAA98';
  const estatuas = { f: '', d: [12, 26, 40, 54, 68, 82, 96, 110].map(x => `<g stroke="${K.CREAM}" stroke-width="1.2" paint-order="stroke">${R(x - 1.3, 85, 2.6, 3, '#8A8070')}${P(`M${x - 1.2} 85 L${x - .8} 79.6 Q${x} 77.6 ${x + .8} 79.6 L${x + 1.2} 85Z`, '#6E6670')}${K.C(x, 77.4, 1.1, '#6E6670')}</g>`).join(''), box: [10, 76, 112, 88] };
  FICHAS['Praga'] = {
    mundo: 'PUENTES', nombre: 'Praga', pais: 'Chequia', color: '#A8B8C4', paisaje: 'costa', suelo: 'ciudad', hora: 16, clima: 'leaves', horizonte: 'city',
    monumento: [
      [K.fachada({ x0: 34, x1: 118, y0: 54, base: 74, c: cast, pisos: [{ tipo: 'ventanas', n: 16 }, { tipo: 'ventanas', n: 16 }], sombra: .1 }),
        K.fachada({ x0: 62, x1: 100, y0: 40, base: 74, c: K.mix(are, cast, .4), pisos: [{ tipo: 'arcos', n: 5 }], sombra: .2 }),
        K.torreReloj({ x: 66, w: 6, top: 18, c: K.mix(are, cast, .3), techo: 'aguja', cTecho: piz, reloj: false, ventanas: false }), K.torreReloj({ x: 74, w: 6, top: 18, c: K.mix(are, cast, .3), techo: 'aguja', cTecho: piz, reloj: false, ventanas: false }),
        K.torreReloj({ x: 90, w: 10, top: 26, c: K.mix(are, cast, .3), techo: 'plano', reloj: true, yReloj: 46 }), K.cupula({ x: 90, y: 34, w: 11, tipo: 'bulbo', c: cobre, linterna: true, costillas: 3 })],
      [K.macizo({ x0: 16, x1: 120, base: 118, alto: 50, c: '#94AA84', ondas: 5, seed: 8 }), ...[[44, 22], [56, 18], [104, 20], [114, 24]].map(([x, h], i) => K.arbolColumna({ x, base: 96, h, w: 3.6, c: '#7E9A70', seed: 40 + i }))],
      [K.puenteArco({ x0: 2, x1: 118, y: 92, n: 7, c: are, grosor: 5 }), estatuas],
      [K.torreGotica({ x: 20, w: 20, top: 16, c: K.shade(are, .06), cTecho: piz })],
    ],
    cAgua: '#A4BCC4',
    composicion: { tapar: .12, tamano: .84, aguaAlto: .6, laterales: .8 },
    adornos: ['castano', 'quiosco', 'farolEuropeo'],
  };
}

// ── Viena: la Riesenrad del Prater (1897), la noria gigante con su llanta calada, los rayos finos y los vagones rojos colgando;
// detrás, pálida, la catedral de San Esteban con su aguja gótica y el techo de tejas en zigzag. Noria, no palacio: distinta de
// Budapest (Parlamento sobre el río) y Berlín (Puerta de Brandeburgo) ──
{ const pie = '#D6CEC0', Tp = K.tonos(pie);
  const techo = { f: P('M18 82 L26 62 L56 62 L62 82Z', '#A8A890'), d: [0, 1, 2, 3].map(r => Array.from({ length: 8 }, (_, i) => { const y = 66 + r * 4, x = 23 + r * 1.4 + i * 4.2; return Ln(`M${f1(x)} ${y + 2} l2 -2 l2 2`, r % 2 ? '#C9B67A' : '#7E9A8A', .9); }).join('')).join('')
    + P('M44 62 L56 62 L62 82 L48 82Z', '#6E6A64', ' opacity=".25"'), box: [18, 62, 62, 82] };
  const ciudad = [[0, 20, 80, '#DCD6CC'], [56, 70, 84, '#D8D2C8'], [104, 120, 82, '#DCD6CC']].map(([x0, x1, y0, c]) => K.fachada({ x0, x1, y0, c, pisos: [{ tipo: 'ventanas', n: 4 }, { tipo: 'ventanas', n: 4 }, { tipo: 'ventanas', n: 4 }], sombra: .2 }));
  FICHAS['Viena'] = {
    mundo: 'NORIA', nombre: 'Viena', pais: 'Austria', color: '#B4B6C8', paisaje: 'ciudad', hora: 16.5, clima: 'leaves', horizonte: 'city',
    monumento: [
      [K.torreReloj({ x: 30, w: 10, top: 34, c: pie, techo: 'aguja', cTecho: '#A09C90', reloj: false }), K.fachada({ x0: 18, x1: 62, y0: 82, c: pie, pisos: [{ tipo: 'arcos', n: 7 }], sombra: .2 }), techo, ...ciudad],
      [K.noria({ x: 76, y: 50, r: 38, c: '#8C8698', cCabina: '#BC7462' })],
    ],
    composicion: { tapar: .2, tamano: .84, solo: true }, // ciudad: nada delante (ni la hilera ni las lomas de perfiles de edificios)
    adornos: ['castano', 'quiosco', 'farolEuropeo'],
  };
}

// ═════════════════════════ Tanda 5: rutas inca, patagonia, este, maya y china (América y Asia) ═════════════════════════

// ── Lima: la Plaza Mayor bajo el cielo gris «panza de burro». A la izquierda la Catedral de piedra clara con sus dos torres de
// campanario y chapitel; a la derecha el Palacio Arzobispal amarillo con los dos grandes balcones cerrados de madera tallada.
// Ciudad: nada delante (solo). Distinta de Cartagena (torre del reloj y casas de colores) y de Cusco (iglesia andina y muros incas) ──
{ const pie = '#D4C6A6', ama = '#DCBE84', mad = '#8A6A54';
  const torre = x => K.torreReloj({ x, w: 13, top: 18, c: pie, techo: 'pira', cTecho: '#9A968E', reloj: false });
  FICHAS['Lima'] = {
    mundo: 'BALCONES', nombre: 'Lima', pais: 'Perú', color: '#B6BCBE', paisaje: 'ciudad', hora: 15, clima: 'leaves', horizonte: 'city',
    monumento: [
      [torre(12), torre(48), K.fachada({ x0: 4, x1: 56, y0: 54, c: pie, pisos: [{ tipo: 'ventanas', n: 5 }, { tipo: 'arcos', n: 3 }], sombra: .14 })],
      [K.fachada({ x0: 19, x1: 41, y0: 50, c: luz(pie, .08), pisos: [{ tipo: 'arcos', n: 2 }, { tipo: 'puertas', n: 1 }], sombra: .2 }), K.hastial({ x: 30, y: 48, w: 22, h: 7, c: luz(pie, .12), marco: '#B4A486', oro: '#B49A6A', curvo: true })],
      [K.fachada({ x0: 58, x1: 118, y0: 50, c: ama, pisos: [{ tipo: 'ventanas', n: 6 }, { tipo: 'puertas', n: 3 }], sombra: .16 })],
      [K.balconLimeno({ x: 73, y: 56, w: 22, h: 16, c: mad }), K.balconLimeno({ x: 103, y: 56, w: 22, h: 16, c: mad })],
    ],
    composicion: { tapar: .2, solo: true },
    adornos: ['palmeraTropical', 'buzon', 'farolEuropeo'],
  };
}

// ── Cusco: la Iglesia de la Compañía sobre la Plaza de Armas, de piedra andesita con sus dos torres de cupulita y el retablo de la
// portada; detrás los cerros con el caserío de paredes blancas y tejas rojas, y delante el muro inca de piedras almohadilladas
// (la Compañía se levanta sobre el Amarucancha). Distinta de Machu Picchu (pico y andenes) y de Lima (balcones) ──
{ const and = '#B4AA98', teja = '#B07A62';
  const caserio = (() => { let f = '', d = ''; semillaLocal(5);
    // casitas de adobe encaladas con techo de teja que trepan los cerros a los dos lados (hileras de atrás para adelante, cada una tapa el pie de la anterior)
    [[50, 6, 30], [60, 2, 38], [72, 0, 42], [54, 88, 114], [64, 80, 118], [75, 78, 120]].forEach(([y, x0, x1]) => {
      for (let x = x0 + rl() * 3; x < x1 - 4; ) { const w = 5 + Math.floor(rl() * 4), top = y + rl() * 2.4, c = K.mix('#ECE4D6', '#DCCFB8', rl()), hh = 8 + rl() * 3;
        f += R(x, top, w - .4, hh, c) + P(`M${f1(x - .8)} ${f1(top + .4)} L${f1(x + w * .5)} ${f1(top - 2.6)} L${f1(x + w + .4)} ${f1(top + .4)}Z`, teja);
        d += R(x + w * .3, top + 3, 1.2, 1.8, '#7A6656') + R(x + w - 1.8, top, 1.4, hh, '#8E8270', ' opacity=".25"'); x += w + 1.5 + rl() * 4; } });
    return { f, d, box: [2, 54, 118, 118] }; })();
  FICHAS['Cusco'] = {
    mundo: 'IMPERIO', nombre: 'Cusco', pais: 'Perú', color: '#B2B48E', paisaje: 'montana', suelo: 'pueblo', hora: 10.5, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [K.macizo({ x0: 0, x1: 120, alto: 92, c: '#B8B48C', ondas: 4, seed: 9 })],
      [caserio],
      [K.torreReloj({ x: 36, w: 13, top: 22, c: and, techo: 'cupula', cTecho: '#A09482', reloj: false }), K.torreReloj({ x: 84, w: 13, top: 22, c: and, techo: 'cupula', cTecho: '#A09482', reloj: false }),
        K.fachada({ x0: 42, x1: 78, y0: 52, c: and, pisos: [{ tipo: 'arcos', n: 3 }, { tipo: 'arcos', n: 3 }, { tipo: 'puertas', n: 1 }], sombra: .16 }), K.hastial({ x: 60, y: 51, w: 26, h: 9, c: luz(and, .1), marco: '#9A8E7A', oro: '#B49A6A', curvo: true })],
      [K.muroInca({ x0: 2, x1: 42, y: 86, c: '#A6A294', talud: 4, puerta: 24, seed: 3 }), K.muroInca({ x0: 80, x1: 118, y: 89, c: '#A29E90', talud: 4, seed: 4 })],
    ],
    composicion: { tapar: .17, laterales: 1.1, lomas: 'dune', tamano: .86 },
    adornos: ['arbusto', 'llama', 'farolMontana'],
  };
}

// ── Bariloche: el Centro Cívico de piedra verde y madera de ciprés, con la torre del reloj y techos de pizarra empinados, sobre el
// lago Nahuel Huapi; del otro lado del lago las agujas nevadas del cerro Catedral, y cipreses de la cordillera a los costados.
// Edificio protagonista, montañas atrás: distinta de Queenstown (la cordillera es la protagonista) ──
{ const pie = '#B2AE9E', piz = '#7E8A86', mad = '#8E6E58';
  const techos = { f: P('M18 80 L24 70 L50 70 L56 80Z M64 80 L70 70 L96 70 L102 80Z', piz), d: Ln('M24 73 H50 M70 73 H96 M22 76.6 H52 M68 76.6 H98', K.shade(piz, .25), .5, ' opacity=".6"') + P('M40 70 L50 70 L56 80 L46 80Z M86 70 L96 70 L102 80 L92 80Z', '#5E6668', ' opacity=".3"'), box: [18, 70, 102, 80] };
  const galeria = { f: '', d: [24, 30, 36, 42, 48, 70, 76, 82, 88, 94].map(x => R(x, 98, 1.2, 16, mad)).join('') + Ln('M20 98 H54 M66 98 H100', mad, 1.2), box: [20, 97, 100, 114] };
  FICHAS['Bariloche'] = {
    mundo: 'LAGO', nombre: 'Bariloche', pais: 'Argentina', color: '#9CB2C2', paisaje: 'montana', hora: 13.5, clima: 'leaves', horizonte: 'peak',
    monumento: [
      [K.cordillera({ x0: 0, x1: 120, top: 26, c: '#A2A6B6', nieve: '#E6EBF0', pie: '#9EAA90', picos: 11, baja: 12, seed: 8, perfil: 1 })],
      [K.agua({ x0: 0, x1: 120, y0: 74, y1: 118, c: '#93AEC4', brillos: 5, seed: 4 })],
      [K.fachada({ x0: 20, x1: 54, y0: 80, c: pie, pisos: [{ tipo: 'ventanas', n: 5 }, { tipo: 'arcos', n: 5 }], sombra: .2 }), K.fachada({ x0: 66, x1: 100, y0: 80, c: pie, pisos: [{ tipo: 'ventanas', n: 5 }, { tipo: 'arcos', n: 5 }], sombra: .2 }), techos,
        K.torreReloj({ x: 60, w: 14, top: 34, c: luz(pie, .06), techo: 'pira', cTecho: piz }), galeria],
      [...[[6, 40], [13, 32], [107, 36], [114, 44]].map(([x, h], i) => K.pino({ x, h, w: 10, c: i % 2 ? '#6E8A72' : '#76927A', seed: 30 + i }))],
    ],
    composicion: { tapar: .14, lomas: 'dune', laterales: .9 },
    adornos: ['pinoNevado', 'arbusto', 'farolMontana'],
  };
}

// ── El Calafate: el glaciar Perito Moreno. La pared de hielo celeste de seracs con sus grietas, la lengua que sube entre los cerros
// hasta la cordillera, el bosque de lengas a los costados y los témpanos flotando en el lago Argentino, lechoso y turquesa.
// Hielo, no faro: distinta de Ushuaia ──
{ const bosque = '#7E9A80';
  FICHAS['El Calafate'] = {
    mundo: 'GLACIAR', nombre: 'El Calafate', pais: 'Argentina', color: '#A2BCC8', paisaje: 'costa', suelo: 'montana', hora: 11, clima: 'snow', horizonte: 'peak',
    monumento: [
      [K.cordillera({ x0: 4, x1: 116, top: 24, c: '#9896A6', nieve: '#E6ECF2', pie: '#A8B4A8', picos: 7, baja: 16, seed: 4, perfil: 1.2 })],
      [K.glaciar({ x0: 4, x1: 116, xa: 24, xb: 96, top: 64, frente: 78, c: '#D4E2E8', grieta: '#94B6C8', seed: 2 })],
      [K.cordillera({ x0: 0, x1: 26, top: 50, c: '#9C98A4', nieve: '#E2E8EE', pie: bosque, picos: 2, baja: 10, seed: 11, perfil: 1, id: 'calI' }),
        K.cordillera({ x0: 96, x1: 120, top: 54, c: '#98949E', nieve: '#E2E8EE', pie: bosque, picos: 2, baja: 9, seed: 12, perfil: 1, id: 'calD' })],
      [K.macizo({ x0: 0, x1: 22, alto: 32, c: bosque, ondas: 3, seed: 5 }), K.macizo({ x0: 100, x1: 120, alto: 26, c: K.shade(bosque, .05), ondas: 3, seed: 6 })],
    ],
    cAgua: '#9CC2C8',
    composicion: { tapar: .1, aguaAlto: .6, enAgua: ({ y0 }) => {
      const wl = y0 + 7, tem = [[30, 4.6, 2.6], [52, 2.6, 1.6], [86, 6, 3.2], [100, 2.4, 1.4]];
      const f = tem.map(([x, w, h]) => P(`M${f1(x - w)} ${f1(wl)} L${f1(x - w * .6)} ${f1(wl - h)} L${f1(x)} ${f1(wl - h * 1.3)} L${f1(x + w * .7)} ${f1(wl - h * .8)} L${f1(x + w)} ${f1(wl)}Z`, '#E4EEF2')).join('');
      const d = tem.map(([x, w, h]) => P(`M${f1(x)} ${f1(wl - h * 1.3)} L${f1(x + w * .7)} ${f1(wl - h * .8)} L${f1(x + w)} ${f1(wl)} L${f1(x + w * .1)} ${f1(wl)}Z`, '#A8C6D4', ' opacity=".6"')).join('');
      return { bajo: `<g opacity=".2" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${f}</g>`, f, d: d + Ln(`M20 ${f1(wl + 2.4)} h12 M64 ${f1(wl + 3.6)} h12 M92 ${f1(wl + 2)} h8`, '#EAF4F4', 1, ' opacity=".9"') }; } },
    adornos: ['pinoNevado', 'arbustoNieve', 'farolNieve'],
  };
}

// ── Washington: el Monumento a Washington, el obelisco de mármol liso (con el cambio de tono de la piedra a un tercio de altura), sobre
// el estanque reflectante del National Mall que lo refleja entero; las hileras de olmos a los lados y, lejos y pálido, el Capitolio.
// Obelisco con su reflejo y el Capitolio: distinto del obelisco de Buenos Aires y del Capitolio de La Habana ──
{ const marmol = '#E2DCD0', olmo = '#8EA07E';
  const capitolio = [K.fachada({ x0: 72, x1: 108, y0: 88, c: '#DCDAD4', pisos: [{ tipo: 'ventanas', n: 7 }, { tipo: 'ventanas', n: 7 }], sombra: .1 }),
    K.cupula({ x: 90, y: 74, w: 17, tipo: 'semi', c: '#DCDAD4', tambor: 10, cTambor: '#E2E0DA', costillas: 6 })];
  FICHAS['Washington'] = {
    mundo: 'MALL', nombre: 'Washington', pais: 'EE.UU.', color: '#A6B8BC', paisaje: 'costa', suelo: 'ciudad', hora: 16, clima: 'leaves', horizonte: 'city',
    monumento: [
      [...capitolio],
      [K.obelisco({ x: 56, w: 10, top: 4, c: marmol, liso: true, cambio: 88 })],
      [...[[12, 24], [19, 30], [26, 26], [33, 22], [40, 18], [104, 22], [111, 26], [117, 20]].map(([x, h], i) => K.arbolColumna({ x, h, w: 5.4, c: i % 2 ? olmo : K.shade(olmo, .06), seed: 80 + i }))],
    ],
    cAgua: '#A4BEC4',
    composicion: { tapar: .12, aguaAlto: .7, enAgua: ({ y0 }) => {
      const wl = y0 + 1.2, o = K.obelisco({ x: 56, w: 10, top: wl - 40, base: wl, c: marmol, liso: true });
      return { bajo: `<g opacity=".3" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${o.f}</g>`, f: '', d: Ln(`M30 ${f1(wl + 3)} h12 M70 ${f1(wl + 4.4)} h14 M48 ${f1(wl + 7)} h8`, '#EEF4F4', 1, ' opacity=".9"') }; } },
    adornos: ['arbolUrbano', 'hidrante', 'farolModerno'],
  };
}

// ── Niágara: las cataratas Horseshoe vistas desde el río. Una sola cortina en herradura con el borde verde esmeralda, la bruma que
// sube del fondo y el Maid of the Mist con la gente de poncho azul; detrás, del lado canadiense, la torre Skylon y dos hoteles pálidos.
// Cortina continua sin selva: distinta de Iguazú (muchos saltos en la selva) y de Cataratas Victoria (pared de basalto) ──
{ const hotel = (x0, x1, y0, c) => K.fachada({ x0, x1, y0, c, pisos: Array.from({ length: Math.round((118 - y0) / 7) }, () => ({ tipo: 'ventanas', n: Math.round((x1 - x0) / 3.4) })), sombra: .22 });
  FICHAS['Niágara'] = {
    mundo: 'CATARATAS', nombre: 'Niágara', pais: 'EE.UU. / Canadá', color: '#A2B8B2', paisaje: 'costa', suelo: 'montana', hora: 13, clima: 'bubbles', horizonte: 'city',
    monumento: [
      [hotel(74, 84, 46, '#D8D8D4'), hotel(104, 116, 42, '#D6D6D2'), K.torreTV({ x: 94, top: 18, w: 4.4, c: '#DAD8D4', vidrio: '#A8B0B6' })],
      [K.herradura({ x0: 0, x1: 120, top: 60, hondo: 5, agua: '#E8EEEC', verde: '#94BCAE', roca: '#ACA69E', veg: '#A8AE84', laderas: .1, seed: 2 })],
      [K.nube({ x0: 14, x1: 106, y: 118, h: 20, c: '#EEF0EE', seed: 7, jorobas: 8 })],
    ],
    cAgua: '#9CBCB4',
    composicion: { tapar: .14, aguaAlto: .8, laterales: 1.15, enAgua: ({ y0 }) => {
      const wl = y0 + 8, b = K.barcoMist({ x: 62, y: wl, s: .58 });
      return { bajo: `<g opacity=".2" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M26 ${f1(wl + 2.4)} h12 M84 ${f1(wl + 3.4)} h12 M50 ${f1(wl + 4.6)} h8`, '#EEF4F2', 1, ' opacity=".9"') }; } },
    adornos: ['arbolOtono', 'arbusto', 'farolModerno'],
  };
}

// ── Tulum: El Castillo, el templo maya chico sobre su basamento, en lo alto del acantilado de caliza con la selva baja, las palmeras
// y el mar Caribe turquesa (apagado) al pie. Templo junto al mar: distinto de Chichén Itzá (la gran pirámide escalonada en la selva) ──
FICHAS['Tulum'] = {
  mundo: 'CARIBE', nombre: 'Tulum', pais: 'México', color: '#A6C4AC', paisaje: 'costa', hora: 10, clima: 'bubbles', horizonte: 'dune',
  monumento: [
    [K.acantilado({ x0: 6, x1: 114, h: 50, c: '#CFC5AE', veg: '#8EA67C', cara: 'der', seed: 3 })],
    [K.templeteMaya({ x: 56, w: 46, base: 76, top: 24, c: '#DCD4C0' })],
    [K.palmera({ x: 16, base: 78, h: 30, lean: 4, ct: '#9A8068', cf: '#7E9E76' }), K.palmera({ x: 24, base: 80, h: 22, lean: -3, ct: '#9A8068', cf: '#86A47C' }), K.palmera({ x: 98, base: 80, h: 26, lean: -5, ct: '#9A8068', cf: '#7E9E76' })],
  ],
  cAgua: '#92C4C0',
  composicion: { tapar: .16, aguaAlto: .9, laterales: 1.1 },
  adornos: ['palmeraTropical', 'sombrilla', 'farolTiki'],
};

// ── Xi'an: los Guerreros de terracota en la fosa 1. Tres guerreros grandes adelante y las filas que se alejan entre los tabiques de
// tierra, cada vez más chicas y pálidas; al fondo, lejos, la muralla de Xi'an con la torre de flechas de doble techo.
// Ejército de barro, no puerta roja: distinta de Pekín (Ciudad Prohibida) ──
{ const barro = '#B6A694', tierra = '#C8B08E';
  const fila = (base, h, c, n, x0, x1, s) => Array.from({ length: n }, (_, i) => K.guerrero({ x: x0 + (x1 - x0) * i / (n - 1), base, h: h * (1 + ((i * 7) % 3 - 1) * .03), c, seed: s + i, dir: i % 2 ? -1 : 1 }));
  const tabique = (y, alto, c, s) => K.macizo({ x0: 0, x1: 120, base: y + alto, alto, c, ondas: 9, seed: s });
  FICHAS["Xi'an"] = {
    mundo: 'TERRACOTA', nombre: "Xi'an", pais: 'China', color: '#C4B092', paisaje: 'desierto', suelo: 'pueblo', hora: 14, clima: 'sand', horizonte: 'city',
    monumento: [
      [K.muro({ x0: 10, x1: 110, y: 62, c: '#D4CAB6', piedra: true, seed: 2 }), K.fachada({ x0: 42, x1: 78, y0: 40, base: 64, c: '#D2C6B0', pisos: [{ tipo: 'ventanas', n: 8 }, { tipo: 'ventanas', n: 8 }, { tipo: 'ventanas', n: 8 }], sombra: .16 }),
        K.techoTeja({ x0: 40, x1: 80, y: 40, alto: 8, c: '#A8A296', vuelo: 4 }), K.techoTeja({ x0: 46, x1: 74, y: 30, alto: 7, c: '#A8A296', vuelo: 3 })],
      [...fila(84, 16, luz(barro, .22), 11, 6, 114, 1)],
      [tabique(80, 8, luz(tierra, .14), 3)],
      [...fila(98, 24, luz(barro, .1), 7, 10, 110, 20)],
      [tabique(94, 10, tierra, 4)],
      [...fila(118, 46, barro, 3, 26, 94, 40)],
    ],
    composicion: { tapar: .16, laterales: 1.2 },
    adornos: ['pino', 'rocaJardin', 'farolPiedra'],
  };
}

// ── Guilin: el río Li entre los picos kársticos. Muchas hileras de pináculos redondeados que se aclaran y se azulan hacia atrás, con
// franjas de niebla entre medio, y en el río calmo la balsa de bambú del pescador con sus cormoranes y el farol. Verde-azulado, con
// niebla y río: distinta de Ha Long (bahía con junco) y de Krabi (una torre de caliza naranja) ──
// pico kárstico de Guilin: pan de azúcar de pie ancho (laderas cóncavas que se abren abajo) y cumbre redondeada, todo cubierto de
// monte; surcos VERTICALES (no estratos: eso es la caliza desnuda de Ha Long y Krabi) y la ladera derecha en sombra
const conoGuilin = (x, h, w, c, seed, base = 118) => { semillaLocal(seed); const T = K.tonos(c), top = base - h, id = 'gu' + seed;
  const s = `M${f1(x - w)} ${base} C${f1(x - w * .55)} ${f1(base - h * .12)} ${f1(x - w * .42)} ${f1(top + h * .4)} ${f1(x - w * .26)} ${f1(top + h * .12)} Q${f1(x - w * .12)} ${f1(top - 1)} ${f1(x + w * .04)} ${f1(top)} Q${f1(x + w * .24)} ${f1(top + 1)} ${f1(x + w * .32)} ${f1(top + h * .16)} C${f1(x + w * .44)} ${f1(top + h * .42)} ${f1(x + w * .6)} ${f1(base - h * .14)} ${f1(x + w)} ${base}Z`;
  let d = P(`M${f1(x + w * .08)} ${f1(top + .4)} Q${f1(x + w * .24)} ${f1(top + 1)} ${f1(x + w * .32)} ${f1(top + h * .16)} C${f1(x + w * .44)} ${f1(top + h * .42)} ${f1(x + w * .6)} ${f1(base - h * .14)} ${f1(x + w)} ${base} L${f1(x + w * .2)} ${base} C${f1(x + w * .2)} ${f1(base - h * .4)} ${f1(x + w * .18)} ${f1(top + h * .3)} ${f1(x + w * .08)} ${f1(top + .4)}Z`, T.som, ' opacity=".45"');
  for (let i = 0; i < 5; i++) { const xx = x + w * (-.3 + i * .14), y0 = top + h * (.12 + rl() * .12); d += Ln(`M${f1(xx)} ${f1(y0)} q${f1((xx - x) * .3)} ${f1(h * .3)} ${f1((xx - x) * .7)} ${f1(h * (.5 + rl() * .3))}`, i < 2 ? T.luz : T.lin, .7, ' opacity=".5"'); }
  for (let i = 0; i < 6; i++) { const xx = x - w * .3 + rl() * w * .6, yy = top + h * (.08 + rl() * .5); d += P(`M${f1(xx - 1.6)} ${f1(yy + 1.2)} Q${f1(xx)} ${f1(yy - 1.8)} ${f1(xx + 1.6)} ${f1(yy + 1.2)}Z`, i % 2 ? T.luz : T.som, ' opacity=".45"'); }
  return { f: P(s, c), d: `<clipPath id="${id}"><path d="${s}"/></clipPath><g clip-path="url(#${id})">${d}</g>`, box: [x - w, top - 1, x + w, base] }; };
FICHAS['Guilin'] = {
  mundo: 'RÍO LI', nombre: 'Guilin', pais: 'China', color: '#8EB2B8', paisaje: 'costa', suelo: 'selva', hora: 8.5, clima: 'leaves', horizonte: 'peak',
  monumento: [
    [...[[12, 40, 18], [38, 52, 18], [64, 44, 17], [90, 58, 19], [112, 40, 15]].map(([x, h, w], i) => conoGuilin(x, h, w, '#BCCCCA', 50 + i, 108))],
    [K.nube({ x0: 4, x1: 116, y: 108, h: 7, c: '#ECF0EE', seed: 3, jorobas: 8 })],
    [...[[24, 64, 22], [56, 80, 22], [84, 56, 20]].map(([x, h, w], i) => conoGuilin(x, h, w, '#9CB8A8', 60 + i))],
    [conoGuilin(108, 68, 20, '#8CAA98', 70), conoGuilin(6, 48, 18, '#88A694', 71)],
  ],
  cAgua: '#A6C6C8',
  composicion: { tapar: .14, aguaAlto: .9, enAgua: ({ y0 }) => {
    const wl = y0 + 8, b = K.balsa({ x: 60, y: wl, s: .7 });
    return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${b.f}</g>`, f: b.f, d: b.d + Ln(`M24 ${f1(wl + 2.6)} h12 M80 ${f1(wl + 3.6)} h12 M52 ${f1(wl + 5)} h10`, '#EEF4F4', 1, ' opacity=".9"') }; } },
  adornos: ['bambu', 'bambuAlto', 'farolPapel'],
};

// ── Hong Kong: el skyline de Victoria Harbour bajo el verde del Victoria Peak. El IFC con su corona escalonada, la torre del Bank of
// China de prismas triangulares con las cruces y sus dos mástiles, el Central Plaza con la punta piramidal dorada y, en el agua, el
// junco de velas rojas (apagadas). Distinta de Shanghái y de Auckland (torre sola y veleros) ──
{ const ifc = (() => { const c = '#BCC4CE', T = K.tonos(c), x = 30;
    const s = `M${x - 7} 118 L${x - 7} 26 L${x - 5.6} 26 L${x - 5.6} 18 L${x - 4} 18 L${x - 4} 12 Q${x} 6 ${x + 4} 12 L${x + 4} 18 L${x + 5.6} 18 L${x + 5.6} 26 L${x + 7} 26 L${x + 7} 118Z`;
    let d = R(x + 2, 12, 5, 106, T.som, ' opacity=".4"'); for (let xx = x - 5.5; xx < x + 6; xx += 2.2) d += Ln(`M${f1(xx)} 28 V116`, T.luz, .5, ' opacity=".7"');
    d += Ln(`M${x - 4} 13 Q${x} 8 ${x + 4} 13 M${x - 5.6} 19 H${x + 5.6} M${x - 7} 27 H${x + 7}`, T.lin, .6, ' opacity=".7"');
    return { f: P(s, c), d, box: [x - 7, 6, x + 7, 118] }; })();
  const boc = (() => { const c = '#A8B2C4', T = K.tonos(c), x = 64; // Bank of China: prismas que terminan en planos inclinados, cruces de acero
    const s = `M${x - 8} 118 L${x - 8} 58 L${x + 8} 42 L${x + 8} 118Z M${x - 8} 58 L${x - 8} 40 L${x + 3} 26 L${x + 8} 32 L${x + 8} 42Z M${x - 2} 33 L${x + 3} 20 L${x + 6} 28Z`;
    let d = P(`M${x} 50 L${x + 8} 42 L${x + 8} 118 L${x} 118Z M${x + 3} 26 L${x + 8} 32 L${x + 8} 42 L${x + 3} 44Z`, T.som, ' opacity=".4"');
    [[58, 80], [80, 102], [102, 118]].forEach(([a, b]) => { d += Ln(`M${x - 8} ${a} L${x + 8} ${b} M${x + 8} ${a} L${x - 8} ${b} M${x - 8} ${b} H${x + 8}`, T.luz, .7, ' opacity=".85"'); });
    d += Ln(`M${x - 8} 40 L${x + 3} 52 M${x - 2} 33 L${x - 8} 58`, T.luz, .6, ' opacity=".7"') + Ln(`M${x + 1} 22 V8 M${x + 4.6} 26 V14`, T.lin, .6);
    return { f: P(s, c), d, box: [x - 8, 8, x + 8, 118] }; })();
  const cplaza = (() => { const c = '#CEC4A4', T = K.tonos(c), x = 92;
    const s = `M${x - 6} 118 L${x - 6} 36 L${x} 26 L${x + 6} 36 L${x + 6} 118Z`;
    let d = R(x + 1.6, 36, 4.4, 82, T.som, ' opacity=".4"') + P(`M${x - 6} 36 L${x} 26 L${x + 6} 36Z`, '#C2AA6E', ' opacity=".7"') + Ln(`M${x} 26 V14`, T.lin, .6);
    for (let y = 40; y < 116; y += 3) d += Ln(`M${x - 5.6} ${y} H${x + 5.6}`, T.lin, .4, ' opacity=".45"');
    return { f: P(s, c), d, box: [x - 6, 14, x + 6, 118] }; })();
  const fondo = [[4, 14, 60], [14, 22, 50], [38, 50, 54], [46, 56, 66], [74, 84, 48], [100, 110, 56], [108, 118, 64]].map(([x0, x1, y0], i) => K.fachada({ x0, x1, y0, c: ['#CED2DA', '#C6CCD6', '#D2D4DA'][i % 3], pisos: Array.from({ length: Math.round((118 - y0) / 6) }, () => ({ tipo: 'ventanas', n: Math.round((x1 - x0) / 3) })), sombra: .2, cornisa: false }));
  FICHAS['Hong Kong'] = {
    mundo: 'PUERTO', nombre: 'Hong Kong', pais: 'China', color: '#A2B0C4', paisaje: 'costa', suelo: 'ciudad', hora: 16.5, clima: 'bubbles', horizonte: 'city',
    monumento: [
      [K.macizo({ x0: 0, x1: 120, alto: 108, c: '#A2B4A2', ondas: 3, seed: 12 })],
      [...fondo],
      [ifc, boc, cplaza],
    ],
    cAgua: '#9EB6C4',
    composicion: { tapar: .14, aguaAlto: .85, enAgua: ({ y0 }) => {
      const wl = y0 + 9, j = K.junco({ x: 52, y: wl, s: .6, c: '#7A5E52', vela: '#BC7A68' });
      return { bajo: `<g opacity=".22" transform="translate(0 ${f1(2 * wl)}) scale(1 -1)">${j.f}</g>`, f: j.f, d: j.d + Ln(`M18 ${f1(wl + 2.4)} h12 M78 ${f1(wl + 3.4)} h12 M92 ${f1(wl + 1.6)} h8`, '#EAF2F4', 1, ' opacity=".9"') }; } },
    adornos: ['arbolUrbano', 'taxi', 'farolModerno'],
  };
}
