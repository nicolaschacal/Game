// ── Publicidad y compras ──
// Un solo módulo con dos caras:
//  · En la app nativa (Capacitor) usa AdMob (@capacitor-community/admob) y RevenueCat
//    (@revenuecat/purchases-capacitor + @revenuecat/purchases-capacitor-ui para el Paywall y el Customer Center).
//  · En la web muestra anuncios simulados (un cartel que se cierra solo) y, con ?debug, compras simuladas,
//    para poder probar todos los flujos sin cuenta de AdMob ni build nativo.
//
// Espacios de publicidad en el juego:
//  · BANNER       → abajo de la pantalla de inicio.
//  · INTERSTICIAL → al perder, cada 3 partidas (nunca antes de 90 s de la anterior).
//  · RECOMPENSADO → revivir gratis, duplicar monedas al perder, abrir un cofre extra.
// Compras (RevenueCat). No hay suscripciones: sólo compras únicas y monedas.
//  · "starter"      → pack de inicio, no consumible (entitlement "starter_pack"): personaje, traje, pasaporte, monedas, stickers, potenciadores.
//  · "season"    → pack del mes, no consumible: producto pv_season_YYYY_MM (ver temporadas.js). Se detecta por el id del producto.
//  · "$rc_lifetime" → sin anuncios para siempre, no consumible (entitlement "no_ads"): sin banner ni intersticiales,
//                     y los premios de los videos (revivir, vidas, duplicar) se reciben directo, sin ver el video.
//  · "coins_s/m/l"→ monedas, consumibles: se entregan al confirmar la compra (nunca al restaurar).

import { t as tt } from './i18n.js';
import { keyOf, currentKey } from './temporadas.js';
export const CONFIG = {
  // IDs de prueba oficiales de Google (sirven en desarrollo sin cuenta). Cambiar por los reales antes de publicar.
  admob: {
    android: { banner: 'ca-app-pub-5234060487291612/7768338943', interstitial: 'ca-app-pub-5234060487291612/4380979468', rewarded: 'ca-app-pub-5234060487291612/2604863361' },
    ios: { banner: 'ca-app-pub-5234060487291612/7576767255', interstitial: 'ca-app-pub-5234060487291612/9250162763', rewarded: 'ca-app-pub-5234060487291612/6263685587' },
    testing: false, // false para producción (anuncios reales)
  },
  revenuecat: {
    // Clave de prueba (Test Store). Para producción: una clave pública por plataforma (goog_… / appl_…) desde el panel de RevenueCat.
    apiKey: { test: 'test_PGIWIvBmdBFGIAlJEzBdlmjrEZW', android: 'goog_GzNLMrXEdMcocrogtyuSWuQCWAs', ios: 'appl_XXXXXXXXXXXXXXXXXXXXXXXX' },
    usarClaveDePrueba: false,      // true sólo para probar con el Test Store (nunca en un build para Play/App Store)
    entNoAds: 'no_ads', entStarter: 'starter_pack',
    // Identificadores de los paquetes dentro de la offering "default" (se arman en el panel de RevenueCat). El precio es orientativo (web).
    paquetes: [
      // Pack de inicio: compra única (paquete personalizado «starter», entitlement starter_pack). Se entrega una sola vez.
      { id: 'starter', tipo: 'starter', nombre: tt('pack.starter'), desc: tt('pack.starter.desc'), precio: 'US$ 2,99' },
      // Pack de temporada: paquete personalizado «season» → producto del mes (pv_season_YYYY_MM)
      { id: 'season', tipo: 'season', nombre: tt('pack.season'), desc: tt('pack.season.desc'), precio: 'US$ 4,99' },
      { id: '$rc_lifetime', tipo: 'noads', nombre: tt('pack.noads'), desc: tt('pack.noads.desc'), precio: 'US$ 3,99' },
      // Monedas (consumibles; paquetes personalizados en la offering)
      { id: 'coins_s', tipo: 'coins', n: 1200, precio: 'US$ 0,99' },
      { id: 'coins_m', tipo: 'coins', n: 4000, precio: 'US$ 2,99', destacado: true },
      { id: 'coins_l', tipo: 'coins', n: 10000, precio: 'US$ 5,99' },
    ],
  },
  intersticialCada: 3, intersticialMinSeg: 90,
  // Páginas legales (términos, privacidad y soporte) en el dominio propio.
  legal: {
    privacidad: 'https://papervoyager.chaccal.com/privacidad.html',
    terminos: 'https://papervoyager.chaccal.com/terminos.html',
    soporte: 'https://papervoyager.chaccal.com/soporte.html',
    eulaApple: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
  },
};
export const esIOS = () => window.Capacitor?.getPlatform?.() === 'ios';

const Q = new URLSearchParams(location.search);
const KEY = 'pv.noads';
const nativo = () => !!(window.Capacitor?.isNativePlatform?.());
const plugin = n => window.Capacitor?.Plugins?.[n];
const plataforma = () => window.Capacitor?.getPlatform?.() === 'ios' ? 'ios' : 'android';
const leerTemp = () => { try { return JSON.parse(localStorage.getItem('pv.seasons') || '[]'); } catch (e) { return []; } };
let noAds = localStorage.getItem(KEY) === '1' || localStorage.getItem('pv.pro') === '1', starter = localStorage.getItem('pv.starter') === '1', temps = leerTemp();
localStorage.removeItem('pv.vf'); // ya no hay suscripción
if (Q.has('gratis')) { noAds = starter = false; temps = []; for (const k of ['pv.starter', KEY, 'pv.pro', 'pv.seasons']) localStorage.removeItem(k); } // ?gratis: vuelve a la versión gratis (pruebas)
let pro = noAds; // pro = sin anuncios
// La página se recarga después de cada partida: el contador de partidas y la hora del último intersticial se guardan,
// si no se reiniciaban en cada recarga y el intersticial («cada 3 partidas») no salía nunca.
const leerN = k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }, guardarN = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
let partidas = leerN('pv.adN'), ultimoInter = leerN('pv.adT'), adsListo = false, consentOpts = false;
// Anuncios precargados: se piden en segundo plano antes de hacer falta, así al tocar no se espera la descarga
let interListo = null, rewListo = null;
const interToca = () => !pro && (partidas + 1) % CONFIG.intersticialCada === 0;
function precargarInter() { const A = plugin('AdMob'); if (!nativo() || !A || interListo || !interToca()) return; interListo = A.prepareInterstitial({ adId: CONFIG.admob[plataforma()].interstitial, isTesting: CONFIG.admob.testing }).then(() => true, () => { interListo = null; return false; }); }
function precargarRew() { const A = plugin('AdMob'); if (!nativo() || !A || noAds || rewListo) return; rewListo = A.prepareRewardVideoAd({ adId: CONFIG.admob[plataforma()].rewarded, isTesting: CONFIG.admob.testing }).then(() => true, () => { rewListo = null; return false; }); }
const avisar = new Set(); // callbacks cuando cambia el estado PRO

// ── Anuncio simulado (web): cartel a pantalla completa con cuenta regresiva ──
function simulado(tipo, seg) {
  return new Promise(ok => {
    const d = document.createElement('div'); d.className = 'adSim';
    d.innerHTML = `<div class="adBox"><small>${tt('ad.space')} · ${tipo === 'rewarded' ? tt('ad.rewarded') : tt('ad.interstitial')}</small><b>${tt('ad.here')}</b><p>${tt('ad.sim')}</p><button disabled>${tt('ad.close')} · <span>${seg}</span></button></div>`;
    document.body.appendChild(d);
    const b = d.querySelector('button'), s = d.querySelector('span'); let t = seg;
    const iv = setInterval(() => { t--; s.textContent = t; if (t <= 0) { clearInterval(iv); b.disabled = false; b.textContent = tipo === 'rewarded' ? tt('ad.reward') : tt('ad.close'); } }, 1000);
    b.onclick = () => { d.remove(); ok(true); };
  });
}

let preAd = null; // lo fija index.html: muestra la oferta de «sin anuncios» antes de un video con recompensa
export const Ads = {
  setPreAd(f) { preAd = f; },
  get enabled() { return !pro; },
  // Punto de entrada a «opciones de privacidad» que pide Google cuando hay formulario de consentimiento (UMP).
  get privacidadAds() { return nativo() && consentOpts; },
  async opcionesPrivacidad() { const A = plugin('AdMob'); try { await A?.showPrivacyOptionsForm?.(); } catch (e) { console.warn('privacy options', e); } },
  async init() {
    if (adsListo) return; adsListo = true;
    const A = plugin('AdMob'); if (!nativo() || !A) return;
    // 1) Consentimiento (UMP de Google: obligatorio para mostrar anuncios en el EEE, Reino Unido y Suiza).
    try { const c = await A.requestConsentInfo(); consentOpts = !!c?.isConsentFormAvailable; if (c?.isConsentFormAvailable && c.status === 'REQUIRED') await A.showConsentForm(); } catch (e) { console.warn('UMP', e); }
    // 2) iOS: permiso de seguimiento (ATT). Si no se pide y el SDK usa el IDFA, Apple rechaza (5.1.2). Sin permiso, los anuncios salen igual (no personalizados).
    if (esIOS()) try { const s = await A.trackingAuthorizationStatus(); if (s?.status === 'notDetermined') await A.requestTrackingAuthorization(); } catch (e) { console.warn('ATT', e); }
    try { await A.initialize({ initializeForTesting: CONFIG.admob.testing, testingDevices: [] }); } catch (e) { console.warn('AdMob init', e); }
    setTimeout(() => { precargarInter(); precargarRew(); }, 1500); // después de que la pantalla quedó armada
  },
  // Banner abajo del inicio. En la web se muestra un marco de ejemplo (#adBanner) para ver el espacio.
  async banner(mostrar) {
    const slot = document.getElementById('adBanner');
    if (pro) { slot?.classList.remove('on'); mostrar = false; }
    const A = plugin('AdMob');
    if (nativo() && A) {
      try {
        if (mostrar) await A.showBanner({ adId: CONFIG.admob[plataforma()].banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: CONFIG.admob.testing });
        else await A.hideBanner();
      } catch (e) { console.warn('banner', e); }
      return;
    }
    slot?.classList.toggle('on', !!mostrar);
  },
  // Intersticial al perder: cada N partidas, con un mínimo de segundos entre uno y otro.
  async intersticialQuizas() {
    partidas++; guardarN('pv.adN', partidas);
    if (pro || partidas % CONFIG.intersticialCada !== 0 || Date.now() - ultimoInter < CONFIG.intersticialMinSeg * 1000) return false;
    const A = plugin('AdMob');
    if (nativo() && A) {
      try { if (!(interListo && await interListo)) await A.prepareInterstitial({ adId: CONFIG.admob[plataforma()].interstitial, isTesting: CONFIG.admob.testing });
        interListo = null; await A.showInterstitial(); ultimoInter = Date.now(); guardarN('pv.adT', ultimoInter); return true; } catch (e) { interListo = null; console.warn('inter', e); return false; }
    }
    ultimoInter = Date.now(); guardarN('pv.adT', ultimoInter);
    await simulado('interstitial', 3); return true;
  },
  // Video con recompensa. Devuelve true si el jugador lo vio entero (y hay que darle el premio).
  async recompensa(motivo) {
    if (noAds) return true; // sin anuncios: el premio llega directo, sin ver el video
    if (preAd) { try { if (await preAd(motivo)) return true; } catch (e) {} } // antes del video: oferta de «sin anuncios» (si la compra, premio directo)
    const A = plugin('AdMob');
    if (nativo() && A) {
      try {
        if (!(rewListo && await rewListo)) await A.prepareRewardVideoAd({ adId: CONFIG.admob[plataforma()].rewarded, isTesting: CONFIG.admob.testing });
        rewListo = null; const r = await A.showRewardVideoAd(); setTimeout(precargarRew, 1000); return !!r; // ya queda el siguiente pedido
      } catch (e) { rewListo = null; console.warn('rewarded', motivo, e); return false; }
    }
    return simulado('rewarded', 3);
  },
};

// ── RevenueCat ──
const avisarMonedas = new Set(); // callbacks al comprar monedas (consumibles)
function setEstado(na, st = starter, tp = temps) { const antes = noAds + '|' + starter + '|' + temps.join(); noAds = !!na; starter = !!st; temps = [...new Set(tp)]; pro = noAds;
  localStorage.setItem('pv.starter', starter ? '1' : '0'); localStorage.setItem(KEY, noAds ? '1' : '0'); localStorage.setItem('pv.seasons', JSON.stringify(temps)); localStorage.removeItem('pv.pro');
  if (pro) document.getElementById('adBanner')?.classList.remove('on'); if (antes !== noAds + '|' + starter + '|' + temps.join()) avisar.forEach(f => f(pro)); }
// Temporadas compradas = productos no consumibles pv_season_YYYY_MM que figuran en el historial del cliente
const tempsDe = info => [...(info?.allPurchasedProductIdentifiers || []), ...(info?.nonSubscriptionTransactions || []).map(t => t.productIdentifier)].map(keyOf).filter(Boolean);
const setDesde = info => { const a = info?.entitlements?.active || {}; setEstado(!!a[CONFIG.revenuecat.entNoAds], !!a[CONFIG.revenuecat.entStarter] || starter, [...temps, ...tempsDe(info)]); };
let offering = null; // offering actual (con precios reales de la tienda)
const paquete = id => offering?.availablePackages?.find(p => p.identifier === id);

export const Iap = {
  paquetes: CONFIG.revenuecat.paquetes,
  get pro() { return pro; },           // sin anuncios
  get sinAnuncios() { return noAds; },
  get starter() { return starter; },    // compró el pack de inicio
  get temporadas() { return temps; },   // claves AAAA_MM de los packs de temporada comprados
  // Temporada a la venta: la del producto que tiene la offering (si cargó); si no, la del mes actual
  get temporada() { return keyOf(paquete('season')?.product?.identifier) || currentKey(); },
  tiene(id) { const p = CONFIG.revenuecat.paquetes.find(x => x.id === id); return p?.tipo === 'starter' ? starter : p?.tipo === 'season' ? temps.includes(Iap.temporada) : p?.tipo === 'noads' ? noAds : false; },
  onCambio(f) { avisar.add(f); },
  onMonedas(f) { avisarMonedas.add(f); },
  // Configura el SDK una sola vez al abrir la app y escucha cambios del cliente (renovaciones, reembolsos, otro dispositivo).
  async init() {
    const P = plugin('Purchases'); if (!nativo() || !P) return;
    try {
      const rc = CONFIG.revenuecat, apiKey = rc.usarClaveDePrueba ? rc.apiKey.test : rc.apiKey[plataforma()];
      if (!apiKey || apiKey.includes('XXXX')) { console.warn('RevenueCat: falta la clave pública de esta plataforma'); return; }
      await P.setLogLevel({ level: rc.usarClaveDePrueba ? 'DEBUG' : 'WARN' });
      await P.configure({ apiKey }); // sin appUserID: RevenueCat genera un id anónimo y lo guarda en el dispositivo
      await P.addCustomerInfoUpdateListener(({ customerInfo }) => setDesde(customerInfo));
      const { customerInfo } = await P.getCustomerInfo(); setDesde(customerInfo);
      await Iap.cargarOfertas();
    } catch (e) { console.warn('RevenueCat init', e); }
  },
  // Trae la offering "current" para mostrar precios reales en la tienda.
  async cargarOfertas() {
    const P = plugin('Purchases'); if (!nativo() || !P) return null;
    try { const { current } = await P.getOfferings(); offering = current || null; return offering; } catch (e) { console.warn('offerings', e); return null; }
  },
  // Precio del paquete tal como lo muestra la tienda (si la offering cargó); si no, el precio orientativo del CONFIG.
  precio(id) {
    const pk = offering?.availablePackages?.find(p => p.identifier === id);
    if (pk?.product?.priceString) return pk.product.priceString;
    // En la app nunca se muestra un precio inventado: si la tienda no respondió, va «…» (Apple/Google exigen el precio real de cada país)
    return nativo() ? '…' : CONFIG.revenuecat.paquetes.find(p => p.id === id)?.precio || '';
  },
  get legal() { return CONFIG.legal; },
  // Compra un paquete. Devuelve 'ok' | 'cancelado' | 'error' | 'solo-app'.
  async comprar(id) {
    const P = plugin('Purchases'), pk0 = CONFIG.revenuecat.paquetes.find(x => x.id === id);
    if (nativo() && P) {
      try {
        if (!offering) await Iap.cargarOfertas();
        const pk = paquete(id);
        if (!pk) return 'error';
        const r = await P.purchasePackage({ aPackage: pk });
        if (pk0?.tipo === 'coins') { avisarMonedas.forEach(f => f(pk0.n)); setDesde(r.customerInfo); return 'ok'; }
        const k = keyOf(r.productIdentifier || pk.product?.identifier);
        setDesde(r.customerInfo); if (pk0?.tipo === 'season' && k) setEstado(noAds, starter, [...temps, k]);
        return Iap.tiene(id) ? 'ok' : 'error';
      } catch (e) {
        if (e?.userCancelled || e?.code === '1' || /cancel/i.test(e?.message || '')) return 'cancelado';
        console.warn('compra', e); return 'error';
      }
    }
    if (!Q.has('debug')) return 'solo-app'; // web: sólo en modo prueba se concede, para revisar el flujo
    if (pk0?.tipo === 'coins') avisarMonedas.forEach(f => f(pk0.n));
    else if (pk0?.tipo === 'starter') setEstado(noAds, true);
    else if (pk0?.tipo === 'season') setEstado(noAds, starter, [...temps, Iap.temporada]);
    else setEstado(true); return 'ok';
  },
  // Restaurar compras (obligatorio en iOS para lo no consumible): sin anuncios, pack de inicio y temporadas. Las monedas no se restauran.
  async restaurar() {
    const P = plugin('Purchases'); if (!nativo() || !P) return false;
    try { const { customerInfo } = await P.restorePurchases(); setDesde(customerInfo); return pro || starter || temps.length > 0; } catch (e) { console.warn('restore', e); return false; }
  },
};
