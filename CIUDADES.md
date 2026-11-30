# Fábrica de ciudades

Cómo se hace una ciudad de Paper Voyager sin dibujar SVG a ojo. Todo está calibrado contra **San Francisco**, la referencia aprobada:
monumento grande y legible, montañas lejanas detrás, lomas delanteras en la paleta del destino que tapan la base, tonos apagados de papel,
borde crema y sombra suave.

| Archivo | Qué tiene |
|---|---|
| `paper-voyager/fichas-ciudades.js` | Las **fichas**: sólo datos (nombre, país, color, paisaje, monumento armado con piezas, adornos). |
| `paper-voyager/kit-ciudades.js` | El **kit**: piezas de papel paramétricas, la paleta derivada, la composición automática y `fila(ficha)`. |
| `paper-voyager/destinos.js` | `TABLA`: las ciudades con ficha van como `fila(FICHAS['Nombre'])` en su lugar de siempre. |
| `scripts/qa-ciudades.py` | Control de calidad automático (capturas reales + reglas medibles + lámina). |
| `paper-voyager/galeria.js` | `index.html?galeria`: miniaturas del fondo real de cada ciudad, para revisar en el iPhone. |

## Agregar una ciudad en 3 pasos

### 1. Escribir la ficha

En `paper-voyager/fichas-ciudades.js` (ejemplo real, Capadocia):

```js
FICHAS['Capadocia'] = {
  mundo: 'GLOBOS', nombre: 'Capadocia', pais: 'Turquía',
  color: '#DCA78C',            // semilla de la paleta: el tono de las colinas del destino
  paisaje: 'desierto',         // costa | montana | ciudad | desierto | selva | nieve
  horizonte: 'peak', hora: 6.9,
  monumento: [                 // capas de atrás hacia adelante; cada capa es una hoja de papel con su borde crema
    [K.macizo({ x0: 2, x1: 118, alto: 44, c: '#E6CCB4' }), K.globo({ x: 24, y: 30, r: 8.5, c: '#C27A62', c2: '#E2C285' })],
    [K.chimenea({ x: 32, h: 68, w: 18, c: '#E0C2A2', sombrero: '#AC8E7A' }), K.chimenea({ x: 59, h: 84, w: 19, c: '#DDBE9C', sombrero: '#A48674' })],
    [K.chimenea({ x: 12, h: 44, w: 15, c: '#D4AE8C', sombrero: '#94786A' })],
  ],
  composicion: { tapar: .22 },  // opcional: qué fracción de la altura tapan las lomas (por defecto .395, la de San Francisco)
  adornos: ['cipres', 'rocaArena', 'farolDesierto'],
};
```

Después, en `TABLA` de `destinos.js`:

- **ciudad nueva** → agregar `fila(FICHAS['Nombre']),` **al final** (los índices guardados no cambian) y sus textos `dest.<índice>.place/country` en `paper-voyager/i18n/*.json`;
  además su fila en `GEO` de `viaje.js` (lat, lon, región; `1` si es remota), su pin al final de `pts` en `world-map.json` (mismo orden que `TABLA`;
  ≥ 30–35 unidades de los demás pines: un pin mide 28 × 1.2 ≈ 34 unidades) y, si corresponde, su lugar en una ruta de `ROUTES`.
  Después correr `python3 scripts/pines-mapa.py` (con `--min 30`: lista los pares de pines demasiado cerca y los vecinos con el orden N/S/E/O al revés);
  si no hay lugar, `python3 scripts/pines-mapa.py --reacomodar` recalcula todos los pines desde su lat/lon (ver el script);
- **ciudad vieja que se migra** → reemplazar su fila por `fila(FICHAS['Nombre']),` **en el mismo lugar** (y borrar sus entradas de `LM_ESCALA`, `LM_X` y `FORE`).

No hay que poner escala, posición ni lomas: salen solas. Para verla: `index.html?preview=Nombre` (sin tildes ni mayúsculas, no guarda nada).

### 2. Correr el QA

```
python3 scripts/qa-ciudades.py                       # San Francisco + todas las fichas
python3 scripts/qa-ciudades.py --ciudades "Nombre"   # una sola (San Francisco va igual primero, como referencia)
```

Arma `www/`, lo sirve (no la raíz: three.js de unpkg está bloqueado por el proxy), abre cada ciudad con chromium (swiftshader, 390×844, DPR 2),
empieza la partida, saca la captura y mide. Deja `qa/galeria.png` (todas lado a lado, San Francisco primero), `qa/reporte.md`,
`qa/<ciudad>.png` y `qa/<ciudad>-mascaras.png` (magenta = monumento visible, rosa = tapado, celeste = lomas). Sale con código 1 si algo falla.

| Regla | Qué mide | Aprobado |
|---|---|---|
| borde | el recorte del monumento no toca los bordes de la pantalla | margen > 3 px |
| base | debajo del pie visible de cada columna del monumento hay una loma (no el final del dibujo) | tapada ≥ 70 %, expuesta ≤ 12 % |
| tamaño | área visible y ancho comparados con San Francisco | área 0.55×–1.6×, ancho ≥ 0.5× |
| pausa | cuánto del monumento queda bajo el botón de pausa | ≤ 3 % |
| color | saturación media y p90 del monumento | ≤ 0.55 / ≤ 0.96 |
| contraste | desvío de luminancia dentro del monumento, y diferencia con el fondo que lo rodea | ≤ 0.25 / ≤ 0.20 |
| plano | mayor zona lisa de un solo color con forma de rectángulo | no > 20 % del monumento con rect > 0.8 |
| consola | errores de consola en el inicio y en la partida | ninguno |

Los rangos de color y contraste se calibraron con `--calibrar` sobre las aprobadas (San Francisco, París, Londres, Moscú, Venecia, Chiang Mai).
Kioto queda afuera a propósito (0.286 / 0.268: estilo viejo de una sola capa, demasiado contraste para las ciudades nuevas).
Las viejas con suelo propio (Londres, Moscú, Venecia) fallan la regla de **base**: es exactamente el "rectángulo de suelo" que ya no se hace.

### 3. Revisar la galería

`index.html?galeria=fichas` en el teléfono (o `?galeria` para todas, `?galeria=borradores`, `?galeria=Melbourne,Hoi An`).
Dibuja el fondo real de cada ciudad con el mismo motor de la partida; tocar una la abre con `?preview=`.
**Pasar el QA no alcanza**: mirarla como un director de arte, al lado de San Francisco.

## El kit

Cada pieza devuelve `{ f, d, box }`: `f` = formas planas (reciben el borde crema), `d` = detalles finos encima, `box` = recuadro en el SVG 120×120.
Todas bajan hasta la base (y = 110–118, queda bajo el piso) **sin suelo propio**.

| Pieza | Para |
|---|---|
| `puenteColgante` | Golden Gate (con los valores por defecto reproduce San Francisco byte a byte) |
| `puenteArco` | puentes de piedra de n ojos |
| `torreReloj` | campanarios / torres de reloj; techo `cupula`, `aguja`, `pira` o `plano` |
| `cupula` | `semi` (semiesfera), `bulbo` (cebolla), `chapitel`; tambor con ventanas y linterna |
| `techoTeja` | techo de pagoda / teja curva con aleros levantados y tejas canal |
| `fachada` | bloque con pisos de `arcos`, `ventanas` o `puertas`, cornisa y bandas |
| `casas` | casas angostas con techo de teja o gablete, persianas, balcones y faroles de alero |
| `farolitos`, `farol` | guirnalda en comba / farolito suelto (van en detalles, sin borde grueso) |
| `karst` | peñasco de caliza con estratos, copa de selva y sombra; `vetas` = chorreaduras de color (la caliza naranja de Krabi) |
| `chimenea` | chimenea de hada con sombrero de basalto, surcos y cuevas |
| `macizo` | loma de roca de cumbre ondulada para unir piezas |
| `junco` | barco de velas de abanico con listones |
| `globo` | globo aerostático de gajos |
| `palmera` | palmera de tronco curvo |
| `agua` | lámina de agua de orilla irregular con brillos |
| `muro` | muro con puertas en arco (rojo con albardilla de teja) o de sillares (`piedra`, con `talud` de muralla de castillo); `pilastras` para cortar superficies grandes |
| `pabellon` | pabellón de madera de Asia oriental: columnas, celosías, friso pintado (`cBanda`) y uno o dos techos de teja curva |
| `tenshu` | torre de castillo japonés: pisos que se angostan, techos verdes, último piso oscuro con friso y shachihoko dorados; devuelve `.techos` |
| `hastial` | frontón triangular o curvo (`curvo`) para poner sobre un techo, en una capa de adelante |
| `escalinata` | escalinata-puente de piedra de frente con su ojo en arco (Bulguksa) |
| `puenteCurvo` | puente de madera en arco con baranda y patas al agua (Thê Húc) |
| `acantilado` | pared de caliza de laderas a plomo con selva en la cima; `cara` = lado de la pared que mira al centro; `vetas` |
| `colaLarga` | barca de cola larga tailandesa (proa levantada con cintas, toldo, caña del motor); `dir` = -1 la da vuelta |
| `baobab` | baobab de Grandidier: columna lisa y alta con copa corta de ramas gruesas y matas de hojas planas |
| `acacia` | acacia paraguas de la sabana: tronco en horqueta y copa ancha y chata en dos pisos |
| `jirafa` | jirafa de perfil con manchas poligonales; `cuello` > 0 la estira hacia adelante (comiendo de una acacia), `dir` = -1 la da vuelta |
| `volcan` | montaña de cumbre ancha casi plana con casquete de glaciares dentado (el Kibo) |
| `mesa` | montaña de cumbre plana: meseta a nivel, pared a plomo con canaletas (`pared` = fracción de la altura) y laderas de escombros |
| `nube` | nube larga y chata (mantel de Table Mountain, franja de nubes, bruma de una catarata): va en su propia capa, cruzada delante |
| `duna` | duna del Namib: lomo con hombro, cresta filosa en S, cara al sol y cara en sombra, ondas de viento |
| `arbolSeco` | árbol muerto de Deadvlei (sólo el tronco lleva borde grueso; las ramas, uno fino) |
| `cascada` | catarata ancha como CERRO: selva en el borde que baja por los costados (`laderas`), pared de basalto y cortinas de agua pintadas encima |
| `faro` | faro de torre ahusada con anillos de color (`bandas`), balcón y linterna con cúpula |
| `veranda` | edificio de galerías: pisos con corredor en sombra, columnas finas y barandas (Casa de las Maravillas) |
| `dhow` | velero del Índico de vela latina (va en el agua con `enAgua`, como el junco) |
| `morro` | domo de granito de laderas casi a plomo y cumbre redondeada (Pan de Azúcar, Morro da Urca), con estrías y manto de selva al pie (`verde`) |
| `teleferico` | cable doble en comba con una cabina, entre dos puntos (va sola en una capa de adelante; sin borde grueso) |
| `tepui` | meseta de arenisca partida en bloques por grietas, borde almenado redondeado, cornisa con selva, cumbre verde y laderas de selva; `muesca` = de dónde cae el agua |
| `chorro` | hilo de agua en caída libre que se abre en hebras y se deshace en bruma (sólo detalles, sin borde grueso) |
| `andenes` | terrazas incas en escalera (`lado` = de qué lado está el escalón más alto) con borde de pasto e hiladas de piedra |
| `ruinas` | casitas incas de piedra sin techo: hastiales en punta (`gablete`), puertas y nichos trapezoidales |
| `arenisca` | peña de arenisca de cumbre abombada en lóbulos, con vetas onduladas de colores y chorreaduras; `cara` = lado a plomo, `caida` = cuánto baja la cumbre hacia el lado abierto (paredes del Siq) |
| `tesoro` | fachada tallada de Al-Khazneh (Petra): dos pisos de columnas, puerta, frontón abajo y tholos con urna entre medios frontones arriba |
| `nicho` | corte en sombra alrededor de una fachada tallada en la roca (sólo detalles, sin borde crema; va en su propia capa) |
| `arbolColumna` | árbol columnar en llama con tronquito (ashokas de Delhi, álamos dorados de Queenstown, álamos de Praga); nunca de bolita |
| `arcoTriunfal` | arco de triunfo (Puerta de la India) con el arco CALADO (`fill-rule="evenodd"`: se ve el cielo y el borde crema rodea el hueco), zócalo rojo, ático escalonado y cuenco |
| `chhatri` | templete de cuatro columnas con cúpula |
| `pilono` | pilono egipcio: dos torres en talud con gola, puerta baja, relieves del faraón y ranuras de los mástiles |
| `obelisco` | obelisco con piramidión y columna de jeroglíficos; `liso` sin jeroglíficos y `cambio` = altura del cambio de tono del mármol (Washington) |
| `coloso` | coloso sentado de frente (nemes, corona doble, trono); en un tono más oscuro que el pilono, si no se funde |
| `columnata` | columnas papiriformes con arquitrave (Luxor, Karnak); `abierto` = capitel de campana |
| `curtiembre` | terraza de piletas de tinte en filas que se alejan (Chouara de Fez) |
| `camello` | dromedario de perfil con o sin jinete; pieza chica, toda en detalles con borde fino |
| `jaima` | carpa bereber baja con franjas y puerta |
| `torreTV` | torre de televisión con cápsula de miradores y antena (Sky Tower) |
| `cordillera` | cresta dentada con manto de nieve de borde dentado, pie de pasto y la ladera derecha en sombra; `perfil` 1–1.4 (triangular ↔ macizo) |
| `vapor` | vapor de lago (TSS Earnslaw): casco, superestructura con ventanas, chimenea roja y humo (va en el agua con `enAgua`) |
| `saltos` | cerro de selva con frente de basalto y MUCHOS saltos, en uno o dos escalones (`repisa`); `curva` hunde el borde (herradura) |
| `torreGotica` | torre gótica de puente con arco de paso, techo de pizarra empinado y agujas en las esquinas |
| `noria` | noria gigante con la llanta calada, rayos, caballetes en A y vagones colgando (Riesenrad) |
| `pino` | conífera de pisos en punta (cipreses de la cordillera), nunca de bolita |
| `balconLimeno` | balcón cerrado de madera con celosías, antepecho, cornisa y ménsula (Lima) |
| `muroInca` | muro de piedras poligonales almohadilladas con talud y puerta trapezoidal opcional (Cusco) |
| `glaciar` | pared de hielo de seracs con caras en sombra irregulares y la lengua que sube, más pálida, hasta la cordillera (Perito Moreno) |
| `herradura` | catarata de UNA cortina continua en herradura con el borde verde esmeralda, el río arriba y acantilados con árboles (Niágara) |
| `barcoMist` | barco de dos cubiertas con la gente de poncho azul (Maid of the Mist; va en el agua con `enAgua`) |
| `templeteMaya` | El Castillo de Tulum: basamento de dos cuerpos, escalinata, templo de tres vanos con columnas-serpiente y santuario arriba |
| `guerrero` | guerrero de terracota de pie, de frente (moño, armadura de placas, faldón); en filas que se achican y aclaran hacia atrás |
| `balsa` | balsa de bambú del río Li con el pescador de sombrero cónico, la pértiga, dos cormoranes y el farol |
| `rama(x1, y1, x2, y2, w1, w2)` | ayuda: cuadrilátero ahusado para troncos y ramas |

Ayudas de color: `tono(c)` (filtro de papel: saturación ≤ .55, luz .34–.84), `tonos(c)` (luz / sombra / oscuro de una pieza), `mix`, `luz`, `shade`.
Primitivas: `P`, `R`, `C`, `Ln`, `arco`, `cut`, `cutFore`.

### Paleta derivada (`paleta(color, suelo)`)

Del color semilla se toma el tono y la saturación (acotada a .12–.5) y se fija la luz con los valores de San Francisco:
bruma = sat ×1.315, luz .933 · colina clara = sat ×1.09, luz .839 · colina oscura = sat, luz .737.
El suelo alrededor, la pista y el piso construido salen del tipo de suelo (`ciudad` usa los de pavimento; `costa`, `desierto`, `montana`, `selva`, `nieve`, `pueblo`).
Con la semilla de San Francisco (`#B0BCC8`) la regla da exactamente su paleta aprobada. Cualquier color se puede pisar con `paleta: { … }`.

### Composición automática (`componer`)

- **Escala**: el ancho del dibujo igual al del Golden Gate; si es más alto que ancho, el área de San Francisco sin pasar 1.12× su altura.
- **Posición**: centrado donde va el puente, sin pasar su borde derecho (así no se corta en pantalla).
- **Lomas (FORE)**: la plantilla es el FORE de San Francisco pasado a coordenadas del recuadro del dibujo (loma baja al centro, dos laterales,
  dos más cercanas y oscuras); la central sube hasta tapar `tapar` de la altura (por defecto .395, la de San Francisco).
- **Extras del paisaje**: `costa` agrega una lámina de agua con brillos entre el monumento y las lomas (las laterales crecen para tapar sus puntas; `enAgua` pone barcos o farolitos flotando con su reflejo). La hilera continua de edificios bajos de `ciudad` está **apagada por defecto**: sólo va con `composicion.edificios: true`.
- Todo se puede sobrescribir en `composicion`: `escala`, `x`, `centro`, `tapar`, `laterales`, `agua`, `aguaAlto`, `aguaAncho`, `enAgua`, `edificios`, `edificiosAlto`, `fore`, `foreExtra`.

Con el Golden Gate, la composición automática devuelve exactamente lo aprobado (escala 1, `lmX` -0.8 y el mismo FORE).

## Reglas visuales

1. Una sola paleta apagada por ciudad; el monumento puede tener UN color de acento (el rojo del puente es el máximo aceptado).
2. Luz desde la izquierda: sombra a la derecha del mismo color oscurecido (hacia la tinta violácea `#3A2A3E`, no hacia negro) a opacidad .35–.5.
3. Profundidad con capas de papel: lo de atrás más pálido y con menos contraste; cada capa con su borde crema.
4. Nada de suelo propio: el pie lo tapan las lomas del destino.
5. Detalles finos (ventanas, tejas, surcos, brillos) en todas las superficies grandes: ningún rectángulo liso.
6. Los objetos chicos (barcos, faroles, globos) van metidos en la escena: en el agua con su reflejo, colgados de algo, entre las piezas.

## Lecciones del usuario

Lo que el usuario rechazó. Cada rechazo nuevo se anota acá.

- **Nada de alto contraste** (lo rechazó dos veces): los monumentos van integrados y apagados, medio mimetizados con el fondo.
- **Nada de cajas planas**: Hoi An eran cajas amarillas lisas; ahora es una hilera de casas con techos de teja, balcones y persianas.
- **Nada de objetos sueltos que no se integran**: el junco de Ha Long estaba flotando delante; ahora navega en el agua con su reflejo.
- **Nada cortado en el borde**: Melbourne y el puente de San Francisco se cortaban contra el borde derecho; la composición automática lo evita.
- **Las capas no siempre son montañas**: en una ciudad las capas de adelante y del fondo son perfiles de edificios, no lomas ni cordilleras. El tipo de capa sale del `paisaje` (tabla `LOMAS` en kit-ciudades.js: ciudad → `city`, montaña/nieve → `peak`, costa/desierto/selva → `dune`) y la ficha lo puede forzar con `composicion.lomas`. Antes de elegir el paisaje, preguntate qué hay realmente alrededor del monumento.
- **No todo monumento necesita capas delante**: si ya resalta solo (Melbourne, la estación Flinders Street), va con `composicion: { solo: true }`: sin lomas, edificios ni agua delante; el QA no le exige base tapada.
- Melbourne era "un rectángulo naranja con cúpula, flotando": ahora es la estación entera (torre del reloj, pabellón con cúpula, arcadas) con la ciudad baja delante.
- **Cada pieza que debe verse por encima de otra va en su propia capa**: dentro de una capa todos los detalles (`d`) se pintan después de todas las formas (`f`), así que las ventanas o hiladas de una pieza de atrás se dibujan ENCIMA de la de adelante. Hastiales sobre los techos del castillo, la puerta delante de la galería, las escalinatas delante de la terraza: cada una en una capa nueva.
- **Ciudades vecinas, iconos distintos**: Hanói y Hoi An no pueden ser las dos "casas con farolitos" ni Krabi, Phi Phi y Ha Long "peñascos con barco". Hanói es el lago Hoàn Kiếm (torre de la Tortuga + puente rojo, casas tubo pálidas detrás); Krabi una sola torre de caliza tibia con vetas naranjas y una barca de cola larga; Phi Phi dos paredes enfrentadas que encierran la bahía; Ha Long, el bosque de peñascos verdes con el junco.
- **Si los adornos del costado tapan una parte clave, correr el monumento** con `composicion.centro` (unidades de mundo; San Francisco = 4.4): en Pekín el farol del costado derecho tapaba el tercer arco; con `centro: 3.2` y `escala: .8` se ven los tres.
- **Un rojo grande y liso sube el contraste contra el cielo**: el muro de la Ciudad Prohibida pasó el QA recién con el rojo aclarado hacia el papel (`#CA9482`) y pilastras + zócalo en sombra. Mejor rojo empolvado que bermellón.
- **Lo que define al monumento no puede quedar debajo de las lomas**: si la base ES el monumento (la terraza y las escalinatas de Bulguksa, la muralla del castillo de Osaka), subir la pieza para que las lomas tapen sólo el pie, o bajar `tapar`. Mirar la captura: el QA puede pasar con lo importante tapado.
- **La regla de base del QA tiene ruido** (±4 %: adornos y monedas que pasan): dejar margen (tapada ≥ 85 %), no quedarse en el borde.
- **Ninguna pieza puede terminar en un corte vertical en el borde del recuadro**: la primera catarata (pared de basalto rectangular de 0 a 120) se veía como una represa recortada; ahora es un cerro de selva que baja por los dos costados y la pared con el agua va pintada adentro. Igual con las dunas de los costados: si el pie cae en x = 120, que llegue en pendiente suave, no a plomo.
- **Una montaña con laderas a plomo se lee como una lápida**: Table Mountain recién se reconoció con la meseta angosta respecto del ancho total (laderas largas hasta el suelo), la pared baja (`pared: .26`) y los picos vecinos (Devil's Peak, Lion's Head) asomando con su propia forma. Mirar el orden real: desde la bahía, Devil's Peak a la izquierda y Lion's Head a la derecha.
- **Una duna con lados rectos es una pirámide** (y El Cairo ya tiene pirámides): lo que la hace duna es el lomo con hombro, la cresta en S y el corte de luz (mitad al sol, mitad en sombra, las dos visibles). Si la cresta queda pegada al borde, la cara al sol desaparece contra la bruma de la mañana.
- **El suelo del destino puede ser parte del monumento**: en Deadvlei la duna sube directo de la salina blanca; en vez de lomas delante, `solo: true` y `paleta: { around, ground, hill }` claros de arcilla. La salina es el piso de la escena, no un rectángulo dentro del dibujo.
- **Fauna y árboles chicos, metidos en la escena**: las jirafas de Nairobi van en la capa de adelante con las patas tapadas por las lomas y una comiendo de la acacia (`cuello: 1`); las acacias del Kilimanjaro, al pie de la montaña. Nunca sueltas flotando.
- **Sabana no es montaña**: Kilimanjaro, Nairobi y Madagascar van con lomas suaves (`paisaje: 'desierto'` con semilla de pasto dorado o tierra roja), aunque el monumento sea un volcán.
- **Ramas finas con borde crema grueso se funden en una mancha**: en árboles de ramas finas (baobab, árbol seco) el borde grueso va sólo en tronco y ramas principales; lo fino, en los detalles o con un borde de 1.6.
- **Nada de monumentos con derechos de imagen**: en Río no va la estatua del Cristo Redentor (tiene derechos de imagen); el Corcovado va como pico pálido sin estatua y el protagonista es el Pan de Azúcar con su teleférico.
- **Un tepui no es una caja**: la meseta lisa de `mesa` se leía como un bloque; `tepui` parte la pared en columnas, almena el borde y le pone selva en la cumbre y en la cornisa. Ojo con los adornos altos del costado: tapaban el pie y el QA de base fallaba.
- **A las ciudades no se les ponen edificios chicos delante** (tanda 4: Ho Chi Minh, Viena): en `paisaje: 'ciudad'` la hilera de edificios bajos delante está apagada por defecto (se pide con `composicion.edificios: true`). Ojo: las lomas de una ciudad son perfiles de edificios (`city`), así que sin la hilera siguen quedando edificitos al pie; si el monumento es la ciudad misma (catedral, noria), `solo: true`, como Melbourne, Osaka y Pekín.
- **Edificios bajos alrededor de una torre se leen como un castillo** (la Sky Tower de Auckland con bloques al pie): pocas torres altas, angostas y pálidas detrás, de alturas distintas, y nada de bloques chicos al pie.
- **Mapa: los pines nuevos cerca de su lugar real, sin taparse, y el orden real entre vecinos** (Fez estaba al sur de Marrakech, Viena encimada con Budapest, Venecia y Pisa): `scripts/pines-mapa.py --min 30` lo chequea. **NO usar `--reacomodar`**: abre todo el mapa y deja ciudades lejos de su lugar (Berlín terminaba en Escandinavia, Madrid y Lisboa en el mar); el usuario prefiere los pines en su lugar aunque Europa quede densa. Ubicar sólo el pin nuevo, a ≥ 30–35 de los vecinos, lo más cerca posible de donde está (corrigiendo con el desfase de los pines vecinos viejos).
- No le gustan los arbolitos de bolita ni una luna extra en el cielo.
- Quiere ver los destinos como se ven dentro del juego, no en maqueta aparte (por eso la galería usa el motor real).

### Lecciones de la tanda 4 (propias, al diseñar; todavía sin el visto bueno del usuario)

- **Un hueco calado es parte del recorte**: el arco de la Puerta de la India y la llanta de la noria van con `fill-rule="evenodd"` en las formas, así el borde crema rodea también el hueco. Pero el QA de base cuenta como "pie expuesto" las columnas del hueco: poner algo detrás que asome por el arco (los ashokas de atrás en Delhi), que además es lo que se ve en la realidad.
- **La nieve no puede ser del color del borde crema**: en Queenstown la nieve crema y la sierra pálida de atrás (con su propio borde) hacían un halo de hielo alrededor de la montaña, como una geoda. Nieve apenas azulada, sin sierra pálida pegada detrás, y un perfil más triangular (`perfil: 1.1`) para que se lea montaña y no bloque.
- **Las sombras colgadas de cada pico se leen como cristales**: en `cordillera` la sombra es UNA: toda la ladera a la derecha de la cumbre más alta.
- **Una duna con cumbre en punta sigue siendo una pirámide** aunque tenga cresta en S: en Merzouga la gran duna va dibujada a mano con la cumbre redondeada y las dos caras curvas (cóncava al sol, convexa en sombra). Distinta de Sossusvlei también por el color (dorado-naranja) y la caravana con las jaimas.
- **Una terraza sola es una bandeja**: la curtiembre de Fez, sola delante de la medina, se veía como una caja apoyada; encajada entre casas de los dos costados (en una capa de adelante) se lee como el patio de piletas que es.
- **Las cataratas de muchos saltos se vuelven cajas** si los costados del cerro caen a plomo: en Iguazú los brazos de la herradura llevan laderas de selva anchas (`laderas: [.5, .08]`), la garganta del fondo un poco de ladera y lomas de selva delante en los costados.
- **Lo que se repite de color se funde**: los colosos de Luxor del mismo tono que el pilono eran manchas; un tono más oscuro y la corona doble los hacen faraones.
- **Mapa**: el centro de Europa estaba saturado (Viena a ~29 de Budapest, Venecia y Pisa). Resuelto: todos los pines se recalcularon con `scripts/pines-mapa.py --reacomodar` (ver Lecciones del usuario).
- **QA**: desde que existen los packs de temporada, la oferta del mes tapaba la captura con `?debug` (y el QA no encontraba el monumento); el QA ahora marca las ofertas como ya vistas antes de abrir la ciudad.

### Lecciones de la tanda 5 (propias, al diseñar; todavía sin el visto bueno del usuario)

- **Un glaciar no es una cúpula**: la lengua de hielo con borde curvo detrás de la pared se leía como un invernadero de vidrio. Va como una
  meseta casi a nivel (trapecio ancho, cumbre plana) MÁS PÁLIDA que la pared, para que los seracs del frente se recorten contra ella; las
  grietas, como caras de bloques irregulares en sombra y no rayas parejas (eran un órgano de tubos). Cerros laterales chicos: si son
  grandes tapan la pared, que es el monumento. Y poca agua delante (`aguaAlto` bajo): el lago tapaba la pared.
- **Picos kársticos de Guilin ≠ Ha Long/Krabi**: con la pieza `karst` (estratos horizontales, caliza desnuda) muchas torres juntas se
  leían como dedos o cúpulas de vidrio. Guilin va con un pan de azúcar de pie ancho y cumbre redonda, todo verde, con surcos verticales
  (`conoGuilin` en la ficha), niebla entre las hileras y el río con la balsa.
- **Una catarata en herradura vista de frente parece una hamaca** si el borde se hunde en curva: el fondo de la herradura va casi recto
  (`hondo` chico, curva de exponente alto), los brazos más claros y el centro en sombra; la bruma grande tapa el pie.
- **Casitas que trepan un cerro**: si cada casa baja hasta la base del dibujo son columnas (se leía un edificio de departamentos); van
  bajitas (≈10), en pocas hileras con huecos que dejan ver el cerro verde.
- **Un obelisco solo es un palito**: el QA de tamaño falla (área 0.55×). Lo que lo hace Washington es el estanque con el reflejo entero
  (`enAgua` con `bajo`), los olmos a los lados (`arbolColumna`, nunca bolitas) y el Capitolio visible, no tapado por los árboles.
- **Ciudades vecinas** (tanda 5): Lima (balcones de madera del Palacio Arzobispal, cielo gris, ciudad `solo`) y Cusco (iglesia de andesita
  con cupulitas, caserío de tejas en los cerros y muro inca) no pueden ser las dos «catedral de la plaza de armas»; Bariloche es el
  Centro Cívico con la cordillera DETRÁS (en Queenstown la cordillera es la protagonista); El Calafate es hielo (Ushuaia es el faro).
- **Nombres con apóstrofo**: `FICHAS["Xi'an"]` va con comillas dobles; `scripts/qa-ciudades.py` y `scripts/pines-mapa.py` ya las leen.
- **Nombres de ruta cortos**: en la ficha del mapa el botón de ruta deja ~109 px para el nombre con 5 sellos (menos con más sellos);
  medido en el juego en los 8 idiomas. `route.china` se acortó (es «Ruta China», fr «Chine», it «Via Cina», pt «Rota China», ja «中国ルート»):
  «Rotta della Cina», «Rota da China» y «Route de Chine» se cortaban. Siguen cortándose dos viejas: «Del Cabo a las…» y «Ruta de Vietn…».
- **Mapa: ningún pin en el mar** (el usuario vio Swakopmund en el Atlántico): `scripts/pines-mapa.py --mar` lista los pines cuyo centro
  cae fuera del polígono `land` y la tierra más cercana del MISMO pedazo de tierra que la ciudad real (si no, Hoi An caía en Filipinas y
  Edimburgo en Islandia). Se pasaron a tierra 33 (con el mínimo movimiento; en Europa occidental, Indochina y Japón–Corea el dibujo es
  chico y quedan a 24–26 entre sí, o como estaban de cerca antes). Quedan en el mar a propósito las islas que no están en el dibujo:
  Isla de Pascua, Phi Phi y Zanzíbar. Al agregar un pin nuevo, correr `--mar` además de `--min 30`.
- **Mapa, Asia oriental**: los pines viejos de Vietnam y Corea estaban corridos al este de su lugar real (en el mar). Con todo pasado a
  tierra, Hong Kong queda en la costa al sur de Shanghái y al este de Ha Long; Guilin queda apenas al norte de Shanghái y al este de Ha Long
  (2 órdenes al revés, inevitables a ≥ 30 de Pekín, Shanghái, Xi'an y Hanói). América, sin ninguno.

## Pendiente

Usan ficha: San Francisco, Melbourne, Ha Long, Hoi An, Capadocia, Krabi, Phi Phi, Hanói, Osaka, Pekín, Busan, Gyeongju, Ciudad del Cabo, Madagascar, Kilimanjaro, Nairobi, Zanzíbar, Sossusvlei, Swakopmund, Cataratas Victoria, Estambul, Marrakech, Río de Janeiro, Salto Ángel, Montevideo, Cartagena, Machu Picchu, Reikiavik, Edimburgo, Lisboa, Amán (70), Petra, Jaipur (71) y la tanda 4, nuevas al final: Delhi (72), Luxor (73), Ho Chi Minh (74), Fez (75), Merzouga (76), Auckland (77), Queenstown (78), Iguazú (79), Praga (80) y Viena (81), y la tanda 5: Lima (82), Cusco (83), Bariloche (84), El Calafate (85), Washington (86), Niágara (87), Tulum (88), Xi'an (89), Guilin (90) y Hong Kong (91), con las rutas `inca`, `patagonia`, `este`, `maya` y `china`. Con las de la tanda 4 quedan activas las rutas `india`, `egipto`, `vietnam`, `marruecos` y `nz`, y se agregaron `centroeuropa` (Berlín → Praga → Viena → Budapest) y `sudamerica` (Río → Iguazú → Buenos Aires). El resto sigue con su fila escrita a mano en `TABLA`
(con `LM_ESCALA`, `LM_X` y `FORE`) y se puede migrar de a una con el mismo procedimiento.
