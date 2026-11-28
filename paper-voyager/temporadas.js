// Pack de temporada: cambia cada mes sin tocar código ni dibujar arte nuevo.
// · En la tienda (App Store / Google Play / RevenueCat) cada mes es un producto propio, no consumible:
//     pv_temporada_AAAA_MM   (ej. pv_temporada_2026_12)
//   y en la offering "default" de RevenueCat el paquete «temporada» apunta al producto del mes en curso.
// · El contenido sale del id del producto: el mes elige una entrada de la rotación (personaje + traje + pasaporte),
//   así que lo que se cobra y lo que se entrega siempre coinciden aunque el panel se actualice tarde.
// · Lo que el jugador ya tenga se le devuelve en monedas (como el pack de inicio).
export const SEASON_COINS = 1500, SEASON_DAYS = 3;
export const SEASON_ITEMS = [['revive', 2], ['shield', 2], ['double', 2]];
// [personaje, traje, región del pasaporte]. Noviembre 2026 = la primera; después sigue en orden y vuelve a empezar.
const ROT = [
  ['tuk', 'invierno', 'eu'], ['minji', 'escenario', 'am'], ['mora', 'lluvia', 'as'], ['layla', 'wadirum', 'af'], ['sipho', 'tormenta', 'oc'],
  ['cal', 'nevada', 'as'], ['mora', 'montana', 'am'], ['nilo', 'nieve', 'eu'], ['nilo', 'marinero', 'oc'],
];
const BASE = 2026 * 12 + 10;
export const PRODUCT_RE = /temporada_(\d{4})_(\d{2})/;
// Clave «AAAA_MM» del mes actual (UTC), o la que sale del id de un producto
export const currentKey = (d = new Date()) => d.getUTCFullYear() + '_' + String(d.getUTCMonth() + 1).padStart(2, '0');
export const keyOf = productId => { const m = PRODUCT_RE.exec(productId || ''); return m ? m[1] + '_' + m[2] : null; };
export function seasonFor(key) {
  const [y, m] = String(key || currentKey()).split('_').map(Number);
  const i = ((y * 12 + m - 1 - BASE) % ROT.length + ROT.length) % ROT.length, [hero, skin, region] = ROT[i];
  return { key: y + '_' + String(m).padStart(2, '0'), hero, skin, region, coins: SEASON_COINS, days: SEASON_DAYS, items: SEASON_ITEMS };
}
// Souvenir de la temporada: el primero de su región que el jugador todavía no tiene (o null si ya los tiene todos)
export const souvenirFor = (V, s) => V.SOUVENIRS.find(x => x.region === s.region && !V.PHOTO?.owned?.includes(x.id)) || null;
