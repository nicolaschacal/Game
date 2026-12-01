# Paper Voyager · Guía para publicar en App Store y Google Play

El repo ya trae el proyecto nativo de Capacitor (`android/` e `ios/`), los íconos y splash generados, three.js empaquetado sin CDN, AdMob y RevenueCat conectados (AdMob con IDs reales en modo prueba, RevenueCat con el Test Store). Lo que queda es trabajo de cuentas y claves, no de código.

## 0. Requisitos en tu máquina

- Node 20+, `npm install` en la raíz.
- **Android:** Android Studio (Ladybug o más nuevo) con SDK 36 instalado.
- **iOS:** una Mac con Xcode 26 (iOS 26 SDK, obligatorio en App Store desde abril 2026) y CocoaPods (`sudo gem install cocoapods`).

## 0.1 Estado del empaquetado (verificado)

- `npm run build` y `npx cap sync` corren sin errores (iOS: el paso `pod install` y `xcodebuild` se saltan en Linux; hacelos en la Mac).
- Fuentes Lilita One, Nunito y Yuji Syuku (recortada a los 2 caracteres del nobori de Kioto) viven en `assets/fonts/` y el build las copia a `www/fonts/` y reemplaza el `<link>` de Google Fonts: la app funciona sin internet. **Si agregás kanji nuevos al juego, regenerá `YujiSyuku-subset.ttf`** (fonttools `pyftsubset` con los caracteres nuevos) o se verán con la fuente de respaldo.
- Íconos/splash: `npm run assets` lee `assets/icon.png`, `assets/splash.png`, `assets/splash-dark.png`. Para elegir entre las variantes icon-A / icon-B, copiá la elegida a `assets/icon.png` (1024x1024) y corré `npm run assets`.
- `capacitor.config.json`: cambiá `appId` (hoy `com.nicolaschacal.papervoyager`) ANTES de publicar y, si lo cambiás, también `applicationId`/`namespace` en `android/app/build.gradle` y el Bundle Identifier en Xcode.

## 1. Flujo diario

```bash
npm run build        # arma www/ (copia el juego + three.js local)
npx cap sync         # copia www/ y los plugins a android/ e ios/
npm run android      # abre Android Studio
npm run ios          # abre Xcode (primero: cd ios/App && pod install)
```

Para probar en el teléfono sin tiendas: Android Studio → Run; Xcode → elegí tu iPhone → Run (hace falta cuenta de Apple Developer para firmar).

Versión: `android/app/build.gradle` (`versionCode`, `versionName`) y en Xcode (Target App → General → Version / Build). Subí `versionCode`/Build en cada envío.

## 2. Publicidad (AdMob)

Cuenta creada (publisher `ca-app-pub-5234060487291612`). Apps y bloques ya cargados en el código; mientras `testing: true` se piden anuncios de prueba.

| Plataforma | App ID | Banner - Bottom | Interstitial - Game Over | Rewarded - Revive and Bonus |
|---|---|---|---|---|
| Android | `~4628391473` | `/7768338943` | `/4380979468` | `/2604863361` |
| iOS | `~5095295339` | `/7576767255` | `/9250162763` | `/6263685587` |

1. Completá los datos de pago en AdMob (Pagos): sin eso Google no revisa las apps.
2. Cuando la app esté en la tienda, vinculala en AdMob (Aplicaciones → Añadir tienda) y subí `app-ads.txt` a tu sitio de desarrollador.
3. Al publicar: `testing: false` en `CONFIG.admob` (`paper-voyager/monetizacion.js`).
4. Para probar en tu teléfono con los IDs reales sin riesgo, agregá tu dispositivo como dispositivo de prueba en AdMob (Configuración → Dispositivos de prueba).
5. iOS pide permiso de seguimiento (ATT). El texto ya está en `NSUserTrackingUsageDescription`; si querés pedirlo, llamá `AdMob.requestTrackingAuthorization()` antes de `initialize` (está documentado en el plugin). Sin seguimiento los anuncios se muestran igual, menos personalizados.
6. Si vas a mostrar anuncios en Europa: en AdMob activá el mensaje de consentimiento (UMP); el plugin lo soporta con `AdMob.requestConsentInfo()` + `showConsentForm()`.

Dónde aparece cada anuncio en el juego:

| Espacio | Cuándo | Código |
|---|---|---|
| Banner | Pantalla de inicio, abajo | `Ads.banner(true/false)` |
| Intersticial | Al perder, cada 3 partidas, mínimo 90 s entre uno y otro | `Ads.intersticialQuizas()` |
| Recompensado | Revivir gratis · Monedas x2 al perder · Un cofre extra | `Ads.recompensa(motivo)` |

En la **web** los tres se ven como carteles simulados (así se puede probar el flujo en Vercel). En la app se reemplazan solos por AdMob. Los jugadores PRO no ven banner ni intersticiales; los recompensados quedan porque los eligen ellos.

## 3. Compras (RevenueCat)

La app ya está configurada con tu clave de prueba `test_PGIWIvBmdBFGIAlJEzBdlmjrEZW` (Test Store: compras simuladas, sin pasar por las tiendas). Entitlements: **`starter_pack`** y **`no_ads`**.

### 3.1 En el panel de RevenueCat

No hay suscripciones: sólo compras únicas (no consumibles) y monedas (consumibles).

| Paquete (offering `default`) | Producto (mismo id en App Store y Google Play) | Tipo | Entitlement | Precio sugerido |
|---|---|---|---|---|
| `starter` | `pv_starter_pack` | No consumible | `starter_pack` | US$ 2,99 |
| `season` | `pv_season_YYYY_MM` (ej. `pv_season_2026_12`) | No consumible | — (se detecta por el id) | US$ 4,99 |
| `$rc_lifetime` | `pv_no_ads` | No consumible | `no_ads` | US$ 3,99 |
| `coins_s` | `pv_coins_1200` | Consumible | — | US$ 0,99 |
| `coins_m` | `pv_coins_4000` | Consumible | — | US$ 2,99 |
| `coins_l` | `pv_coins_10000` | Consumible | — | US$ 5,99 |

1. Creá los productos y los dos entitlements de la tabla.
2. **Offering** `default` con los seis paquetes. Marcala como *current*.
3. **Cada mes**: creá en las tiendas el producto del mes siguiente (`pv_season_YYYY_MM`), esperá a que lo aprueben y cambiá el paquete `season` para que apunte a él. El contenido sale solo del id (ver `paper-voyager/temporadas.js`): no hace falta tocar código. Si el panel se actualiza tarde, el jugador recibe lo del mes del producto que compró, que es el que se muestra en la tienda.
4. No hace falta Paywall ni Customer Center: la tienda del juego muestra los packs y el botón «Restaurar compras».
5. **Claves**: Project settings → API keys. Copiá la pública de Google (`goog_…`) y la de Apple (`appl_…`) a `CONFIG.revenuecat.apiKey` en `monetizacion.js` y poné `usarClaveDePrueba: false`.

### 3.2 En las tiendas

- **Google Play Console** → Monetización → Productos integrados en la app: los seis productos de la tabla (los de monedas se marcan como consumibles en RevenueCat). Conectá Play con RevenueCat (cuenta de servicio).
- **App Store Connect** → In-App Purchases: `pv_starter_pack`, `pv_season_…` y `pv_no_ads` como *Non-Consumable*; los de monedas como *Consumable*. Cargá la clave de In-App Purchase (.p8) en RevenueCat.
- Los precios orientativos que muestra la tienda del juego (`CONFIG.revenuecat.paquetes[].precio`) se reemplazan solos por los reales cuando la offering carga.

### 3.3 Cómo está implementado (`paper-voyager/monetizacion.js`)

- `Iap.init()` al abrir: `Purchases.configure({ apiKey })`, `addCustomerInfoUpdateListener` (renovaciones, reembolsos, otro dispositivo) y `getCustomerInfo()` para saber si ya es PRO. Sin `appUserID`: RevenueCat crea un id anónimo y lo guarda; si más adelante agregás login, llamá `Purchases.logIn({ appUserID })`.
- `Iap.cargarOfertas()` → `getOfferings().current` para precios reales.
- `Iap.comprar(id)` → `purchasePackage`; distingue cancelación (`userCancelled`) de error, y vuelve a chequear el entitlement en el `customerInfo` que devuelve.
- `Iap.paywall()` → `RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier })`.
- `Iap.centroCliente()` → `RevenueCatUI.presentCustomerCenter()`.
- `Iap.restaurar()` → `restorePurchases()` (Apple lo exige como botón visible).
- El estado PRO se guarda en el dispositivo para arrancar rápido, pero la verdad siempre es el `customerInfo` del SDK.

Qué da PRO en el juego: sin banner ni intersticiales y +25 % de monedas al guardar cada partida. Si querés sumar más (un personaje exclusivo, por ejemplo), `Iap.pro` ya está disponible en todo `index.html`.

## 4. Google Play

1. Cuenta de desarrollador (US$ 25, una vez). Las cuentas personales nuevas deben hacer una **prueba cerrada con 12 testers durante 14 días** antes de poder publicar en producción.
2. Firmá la app: Android Studio → Build → Generate Signed Bundle (crea un keystore y **guardalo con la contraseña**; sin él no se puede actualizar la app). Subí el `.aab`.
3. Target API 36 (ya está en `android/variables.gradle`); es obligatorio para apps nuevas desde el 31 de agosto de 2026.
4. Ficha: nombre, descripción corta/larga, ícono 512, feature graphic 1024×500, 4+ capturas de teléfono, clasificación de contenido (cuestionario IARC), declaración de anuncios ("sí, contiene anuncios"), **Data safety** (AdMob recoge ID de publicidad; ubicación aproximada sólo si el jugador activa el clima; RevenueCat guarda el id anónimo de compra) y la URL de política de privacidad (ver punto 6).
5. Compras: completá el perfil de pagos del Play Console antes de crear productos.

## 5. App Store

1. Apple Developer Program (US$ 99/año). Si facturás menos de US$ 1M al año, inscribite en el **Small Business Program** (comisión 15 % en vez de 30 %).
2. `cd ios/App && pod install`, abrí `App.xcworkspace`, elegí tu Team en Signing. Archive → Distribute → App Store Connect.
3. Capabilities necesarias: In-App Purchase (se agrega sola con RevenueCat).
4. App Store Connect: ficha, capturas 6.9" y 6.5" (solo iPhone: la app ya no es universal), categoría Juegos, clasificación por edades, **App Privacy** (anuncios → "Identifiers / Advertising data", compras → "Purchase history", ubicación aproximada opcional), URL de privacidad.
5. Revisión: cada pack muestra su contenido y el precio real de la tienda antes de comprar; el pie de la pestaña PRO enlaza Términos y Privacidad.

## 6. Política de privacidad

`privacidad.html` en este repo es un borrador listo para publicar en Vercel (`https://<tu-dominio>/privacidad.html`). Revisalo y completá tu nombre y correo de contacto. No es asesoramiento legal.

## 7. Lo que todavía no está

- **i18n**: listo en 8 idiomas (es, en, pt, fr, de, it, ja, ko). Las fichas de las tiendas todavía hay que escribirlas.
- **Música**: las pistas van en `paper-voyager/audio/` (menu.mp3, run.mp3); el build avisa si faltan.
- **IDs reales** de AdMob y RevenueCat (puntos 2 y 3).
- **Probar en teléfonos reales**: sonido, vibración (en iOS va por Haptics), rendimiento del WebGL en gama baja, y los flujos de compra con cuentas de prueba (License testers en Play, Sandbox testers en App Store Connect).
- **Capturas y textos de las fichas**.

## 8. Checklist de aprobación (revisado nov. 2026)
- [ ] `CONFIG.admob.testing = false` e IDs reales de AdMob (también `GADApplicationIdentifier` en Info.plist y `APPLICATION_ID` en AndroidManifest).
- [x] Android: `usarClaveDePrueba = false` y clave `goog_…` (falta `appl_…` para iOS).
- [ ] RevenueCat: offering `default` con `starter`, `season`, `$rc_lifetime` y `coins_s/m/l` (ver tabla de la sección 3.1); entitlements `starter_pack` y `no_ads`.
- [ ] `privacidad.html` y `terminos.html`: completar nombre y correo, publicarlas en el dominio propio y actualizar `CONFIG.legal`.
- [ ] App Store Connect: URL de privacidad, enlace al EULA estándar de Apple en la descripción (o EULA propio), capturas de la pestaña PRO para la revisión de las compras.
- [x] Clima real eliminado: ahora es un interruptor día/noche, sin ubicación ni servicios externos.
- [ ] AdMob: activar el mensaje de consentimiento (UMP/GDPR) y el de ATT en la consola de AdMob → «Privacidad y mensajes». El código ya los pide al iniciar.
- [ ] Lista completa de `SKAdNetworkItems` de Google en Info.plist (hoy hay una sola).
- [ ] Público objetivo: declarar 13+ (no «Familias»/«Kids»), o pasar AdMob a anuncios para niños.
- [ ] Google Play (cuenta personal nueva): prueba cerrada con 12+ testers durante 14 días seguidos antes de pedir producción.
- [ ] DSA (Unión Europea): declarar estado de «comerciante» en ambas tiendas.
