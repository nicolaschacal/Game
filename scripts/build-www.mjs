// Arma la carpeta www/ que Capacitor empaqueta dentro de la app:
// copia el juego y sus módulos, y deja three.js como archivo local (sin CDN, para que funcione sin internet).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/vendor', { recursive: true });
cpSync('paper-voyager', out + '/paper-voyager', { recursive: true, filter: s => !/\.(py|mjs~)$/.test(s) });
cpSync('node_modules/three/build/three.module.js', out + '/vendor/three.module.js');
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
html = html.replace('https://unpkg.com/three@0.164.1/build/three.module.js', './vendor/three.module.js');
// Dentro de la app, Capacitor expone window.Capacitor; lo cargamos antes del juego.
html = html.replace('<script type="importmap">', '<script src="./capacitor.js"></script>\n<script type="importmap">');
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
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
    setTimeout(hide, 2500); } } catch (e) {}
  // Vibración: en iOS navigator.vibrate no existe; usamos Haptics
  if (!navigator.vibrate && P.Haptics) navigator.vibrate = function(p){ try { var n = Array.isArray(p) ? p.length : 1; for (var i = 0; i < Math.min(n, 3); i++) setTimeout(function(){ P.Haptics.impact({ style: 'LIGHT' }); }, i * 60); } catch (e) {} return true; };
})();`);
if (existsSync('paper-voyager/audio/menu.mp3')) console.log('música incluida');
else console.log('aviso: faltan las pistas de paper-voyager/audio/; la app va sin música (sólo efectos)');
console.log('www/ listo');
