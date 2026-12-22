// Arma la carpeta www/ que Capacitor empaqueta dentro de la app:
// junta y minifica el juego y three.js en pocos archivos (sin CDN, para que funcione sin internet) y copia los recursos.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/paper-voyager', { recursive: true });
// Sólo lo que el juego pide: los .js van juntos en juego.js y los íconos grandes son para las tiendas
cpSync('paper-voyager', out + '/paper-voyager', { recursive: true, filter: s => !/\.(py|mjs~|js)$|icon-(512|1024)\.png$/.test(s) || /app-icon-512\.png$/.test(s) });
writeFileSync(out + '/paper-voyager/world-map.json', JSON.stringify(JSON.parse(readFileSync('paper-voyager/world-map.json', 'utf8'))));
for (const f of readdirSync('paper-voyager/i18n')) if (f.endsWith('.json')) writeFileSync(out + '/paper-voyager/i18n/' + f, JSON.stringify(JSON.parse(readFileSync('paper-voyager/i18n/' + f, 'utf8'))));
// Vercel sirve www/ tal cual: va la política de privacidad (los prototipos viejos ya no entran en la app)
for (const f of ['privacidad.html', 'terminos.html', 'soporte.html']) if (existsSync(f)) cpSync(f, out + '/' + f);
// íconos web en la raíz: iOS pide /apple-touch-icon.png al agregar el sitio a inicio
cpSync('paper-voyager/apple-touch-icon.png', out + '/apple-touch-icon.png');
if (existsSync('favicon.ico')) cpSync('favicon.ico', out + '/favicon.ico');
// Fuentes (Lilita One, Nunito, Yuji Syuku recortada a los 2 caracteres del nobori de Kioto) locales: la app funciona sin internet
cpSync('assets/fonts', out + '/fonts', { recursive: true });
let html = readFileSync('index.html', 'utf8');
html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.g[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link href="./fonts/fonts.css" rel="stylesheet">');
// Dentro de la app, Capacitor expone window.Capacitor; lo cargamos antes del juego.
html = html.replace(/<script type="importmap">.*?<\/script>/, '<script src="./capacitor.js"></script>\n<!--precarga-->');
// El módulo de index.html + sus imports → paper-voyager/juego.js. Tienda, mochila, etc. quedan en archivos aparte que se cargan al usarlos.
// Va dentro de paper-voyager/ porque i18n.js busca ./i18n/ al lado suyo (import.meta.url).
const MOD = /<script type="module">([\s\S]*?)<\/script>/, src = html.match(MOD)[1];
const res = await build({ stdin: { contents: src, resolveDir: process.cwd(), sourcefile: 'juego.js', loader: 'js' }, entryNames: 'juego', chunkNames: 'm-[name]-[hash]', outdir: out + '/paper-voyager',
  bundle: true, splitting: true, format: 'esm', minify: true, target: ['chrome89', 'safari15'], charset: 'utf8', legalComments: 'none', metafile: true, logLevel: 'warning' });
const outs = res.metafile.outputs, entry = out + '/paper-voyager/juego.js', pre = new Set(), sigue = f => { if (pre.has(f)) return; pre.add(f); outs[f].imports.filter(i => i.kind === 'import-statement').forEach(i => sigue(i.path)); };
sigue(entry);
html = html.replace(MOD, () => '<script type="module" src="./paper-voyager/juego.js"></script>')
  .replace('<!--precarga-->', [...pre].map(f => `<link rel="modulepreload" href="./${f.slice(out.length + 1)}">`).join('\n'));
writeFileSync(out + '/index.html', html);
writeFileSync(out + '/capacitor.js', `// Puente mínimo: Capacitor inyecta window.Capacitor en la WebView nativa. En la web este archivo no hace nada.
(function(){ if (!window.Capacitor) return;
  // Plugins que el juego busca por nombre en window.Capacitor.Plugins (AdMob, Purchases, RevenueCatUI, Haptics, StatusBar, SplashScreen)
  var P = window.Capacitor.Plugins || {};
  try { P.StatusBar && P.StatusBar.hide(); } catch (e) {}
  // La pantalla nativa se oculta recién cuando la del juego (idéntica) ya está pintada con sus fuentes: sin parpadeo ni salto.
  // Si algo falla, la nativa se va sola a los 3 s (launchShowDuration en capacitor.config.json).
  try { if (P.SplashScreen) { var hid = false, hide = function(){ if (hid) return; hid = true; P.SplashScreen.hide({ fadeOutDuration: 150 }); };
    var ready = function(){ (document.fonts && document.fonts.ready || Promise.resolve()).then(function(){ requestAnimationFrame(function(){ requestAnimationFrame(hide); }); }); };
    // Aviso desde index.html apenas existe #splash. DOMContentLoaded espera a que corra TODO el juego (módulos), y ese rato se veía sólo el azul.
    window.__pvSplashLista = function(){ var go = function(){ requestAnimationFrame(function(){ requestAnimationFrame(hide); }); }; var f = document.fonts; Promise.race([f ? Promise.all([f.load("900 16px Nunito"), f.load("400 16px 'Lilita One'")]) : Promise.resolve(), new Promise(function(r){ setTimeout(r, 400); })]).then(go, go); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
    setTimeout(hide, 2500); } } catch (e) {}
  // Vibración: en iOS navigator.vibrate no existe; usamos Haptics
  if (!navigator.vibrate && P.Haptics) navigator.vibrate = function(p){ try { var n = Array.isArray(p) ? p.length : 1; for (var i = 0; i < Math.min(n, 3); i++) setTimeout(function(){ P.Haptics.impact({ style: 'LIGHT' }); }, i * 60); } catch (e) {} return true; };
})();`);
if (existsSync('paper-voyager/audio/menu.mp3')) console.log('música incluida');
else console.log('aviso: faltan las pistas de paper-voyager/audio/; la app va sin música (sólo efectos)');
console.log('www/ listo');
