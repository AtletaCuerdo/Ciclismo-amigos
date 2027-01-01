# RideCrew (repositorio Ciclismo-amigos): web de rodillos

Web para rodar y entrenar en rodillo con amigos. Conecta rodillos y sensores por Web Bluetooth
desde el navegador, con recorrido 3D, entrenamientos ERG y salida en grupo en tiempo real.
Todo en español: código, comentarios, interfaz y mensajes de commit.

- **Producción:** https://atletacuerdo.github.io/Ciclismo-amigos/ (cada push a `main` despliega
  en GitHub Pages; allí `BASE_PATH=/Ciclismo-amigos/`).
- **Navegadores:** Chrome en PC, Mac y Android, y Bluefy en iPad e iPhone (Safari no tiene Web Bluetooth).

## Stack y comandos

Vite 5, React 18, TypeScript 5.6, three.js 0.180 y Firebase 12 (Realtime Database).

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local en `http://localhost:5173` (o `iniciar-web.bat`) |
| `npm run dev:https` | HTTPS autofirmado para probar desde el iPad en la red local |
| `npm run build` | `tsc --noEmit` y build a `dist/` |
| `npm run typecheck` | Solo comprueba los tipos |

Web Bluetooth solo funciona en un contexto seguro (`https://` o `localhost`), y `requestDevice`
tiene que llamarse dentro del propio clic.

## Estructura

- `src/ble/`: conexión BLE (`SensorBle.ts`), perfiles de dispositivo y parsers (FTMS, potencia, FC, CSC).
- `src/recorrido/`: escena 3D (`escena.ts`), ciclista (`ciclista3d.ts` monta bici + humano), bici con
  geometría real de talla 56 (`bici.ts`: cuadro, horquilla, cockpit, transmisión y cadena animada),
  mallas por campos de distancia (`sdf.ts`), caché de esas mallas en IndexedDB (`cacheMallas.ts`,
  **subir VERSION si cambia su generación**), humano con IK de piernas, brazos, agarre de dedos y
  tronco ajustado al manillar (`ciclistaHumano.ts`), casco y gafas (`equipamiento.ts`), zapatillas
  (`zapatilla.ts`), avatar, física, perfil de 17 km y terreno.
- `src/entrenamientos/`: 193 entrenamientos (y `texto.ts`, entrenos escritos como texto): base (`catalogo.ts`) + biblioteca ampliada (`biblioteca.ts`,
  propia, basada en protocolos clásicos; potencias en % del FTP), importador de archivos .zwo/.mrc/.erg
  (`importar.ts`, categoría automática por intensidad),
  entrenamientos propios (`propios.ts`, se guardan en el navegador) y tipos.
- `src/entrenamiento/`: grabación de la sesión, resumen, exportación TCX y almacén del historial.
  Logros (`logros.ts`, 97 por categorías; subir `VERSION_LOGROS` al añadir más para no celebrar
  de golpe los que ya se tenían) y niveles 1-100 (`niveles.ts`: XP del historial; `nivelPublico.ts`
  guarda mi nivel y lo publica en `salas/{sala}/ciclistas/{uid}/nivel`, que necesita las reglas nuevas).
- `src/multijugador/`: Firebase y el hook `useSalida` para la salida en grupo.
- `src/cuenta/`: cuentas (Firebase Auth: Google y correo/contraseña; **sin cuenta no se puede usar la web**:
  `App` solo enseña `PantallaCuenta` y `usuarioActual()` ya no entra de forma anónima) y sincronización «primero en local» en `usuarios/{uid}/…` (perfil, propios, historial,
  muestras en texto y `borrados` para que lo borrado no vuelva). El historial local avisa a la nube
  con `establecerEspejo` (almacen.ts). Pantalla: `components/PantallaCuenta.tsx`.
- `src/strava/strava.ts` + `src/components/Strava.tsx`: subida automática a Strava (OAuth; cada
  ciclista guarda su refresh token en el navegador). Oculto mientras no existan
  `VITE_STRAVA_CLIENT_ID` y `VITE_STRAVA_INTERMEDIARIO` (irán en `.env.production`; no son secretos).
- `servidor-strava/`: intermediario para Cloudflare Workers (`worker.js`, guarda el Client Secret)
  y `GUIA.md` con los pasos que hace el usuario (aplicación en Strava + Worker).
- `src/components/`: pantallas y paneles de React.
- `firebase/database.rules.json`: reglas de la Realtime Database. Si cambian, el usuario tiene
  que pegarlas a mano en la consola de Firebase.
- `public/modelos` y `public/texturas`: recursos CC0 (Quaternius, Poly Haven); créditos en
  `public/CREDITOS.md` y en Ajustes (`src/components/Creditos.tsx`; si se usa algo CC-BY, citarlo ahí).
- `public/modelos/realistas/`: modelos escaneados de Poly Haven (rocas, tocones, tronco, ramas,
  helecho, plantas con flor) simplificados con gltf-transform (`simplify`, `resize 512`, `webp`).
  Los originales están fuera del repo en `CLAUDE/recursos-3d/polyhaven/modelos/`. Los árboles de
  Poly Haven pesan 40-950 MB (calidad cine): no sirven en tiempo real.
- Texturas del suelo en KTX2 (comprimidas para la GPU, clave para que el iPad no se quede sin
  memoria) junto a los JPG de respaldo. Si se cambia un JPG, regenerar con
  `herramientas/comprimir-texturas.mjs`. El transcodificador está en `public/basis/`.
- En iPhone/iPad (`esDispositivoIos()`): sin MSAA, resolución ≤ 1,25, sombras 1024, cielo 2k.
  Si se pierde el contexto WebGL, `VistaRecorrido` recrea la escena en calidad media.
- `pruebas/`: páginas de prueba locales (en `.gitignore`), p. ej.
  `pruebas/ciclista.html?vista=lado|manos|pies|cockpit|bici|transmision|cabeza…&modelo=…&casco=…`.

## Estado actual (2026-09-27)

24-11: **Weekend Warriors** (app del club, repo `AtletaCuerdo/weekend-warriors`): su botón «Hacer en RideCrew»
abre `https://ridecrew.tricoach.es/#ww=<base64url de JSON { v: 1, e: [{ id, n, d, f, b }] }>`.
`entrenamientos/weekendWarriors.ts` (`LLEGARON_DE_WW`, al cargar el módulo) los valida con `validar` de
`compartidos.ts` (ahora exportada), les pone categoría con `categoriaSegunIntensidad` y los guarda como propios
`ww-…` (si llega el mismo id, se sustituye); se sincronizan con la cuenta como cualquier propio. La web abre
en Entrenamientos con un aviso. **Sin reglas nuevas.** Si cambia el formato, cambiar también `src/ridecrew.ts` de WW.

Nombre visible: **RideCrew** (título «RideCrew by TriCoach», cabecera, icono «RC», rotulación del maillot,
TCX y Strava). La dirección, el repositorio, Firebase y las claves de localStorage siguen con
«ciclismo-amigos». Cyclink se descartó: es marca de Shimano en la UE.


27-09: paso 3 del plan. Perfil de la vuelta pequeño en la esquina inferior derecha (al tocarlo
se amplía; clave `rodillos.perfilVuelta`) y, con el móvil en horizontal (`max-height: 520px`),
el marcador en una sola fila sin las medias ni el detalle de la vuelta.

Antes (26-09): iPad (KTX2, límites iOS, recuperación del contexto WebGL), pantalla siempre
encendida (NoSleep) y aerodinámica según bici, casco y ruedas. Commit `9d2cb19`:
- Marcador del recorrido en la barra superior, en dos filas; el centro queda libre.
- Bici nueva: geometría real (la rueda ya no toca el cuadro), cuadro y cockpit de una pieza
  con uniones suaves, logotipo en el diagonal, manetas, cadena de eslabones, discos perforados.
- Postura: tronco inclinado para llegar al manillar, manos agarrando las manetas; en la cabra,
  codos en los reposabrazos y puños en las puntas del acople.
- Casco rígido de verdad (grosor, rejillas con paredes de espuma, banda fina) y zapatillas.
- Generar las mallas cuesta unos 2-3 s la primera vez; luego se leen de IndexedDB.

27-09: paso 4 del plan. Rocas con musgo, tocones, tronco caído, ramas, helechos y plantas con
flor escaneados (Poly Haven, CC0) junto a la carretera, en lugar de las rocas estilizadas; pantalla
de Créditos en Ajustes. Solo se dibujan cerca (45-190 m) y sin mapas de oclusión/rugosidad para
ahorrar memoria en el iPad.

27-09 (tarde): subida automática a Strava programada y probada con un Strava simulado
(conectar, subir, esperar el procesado, poner «Virtual Ride», desconectar). Falta que el usuario
cree la aplicación de Strava y el Worker (ver `servidor-strava/GUIA.md`) y me pase el Client ID y
la dirección del Worker. Strava limita las apps nuevas a 1 atleta: hay que pedir más capacidad.

27-09 (noche): rodar con amigos (el objetivo principal de la web). Inicio: «Amigos rodando ahora»
(, solo lectura) y «Rodar a su lado». El punto del circuito es  + km grabados
(la grabación, el TCX y Strava siguen con lo pedaleado). Entrar al recorrido une a la salida en grupo.
Rebufo ( en fisica.ts): hasta −30 % de aire a menos de 3 m de otro y nada a 12 m; también
baja el Cw que se envía al rodillo; indicador junto a los vatios y tiempo a rueda. Chat del grupo
(, ) con mensajes rápidos; **necesita las reglas nuevas pegadas**.

27-09 (noche): rodar con amigos, el objetivo principal de la web. Inicio: «Amigos rodando ahora»
(`useConectados`, solo lectura) y «Rodar a su lado». El punto del circuito es `adelanto` + km grabados
(la grabación, el TCX y Strava siguen con lo pedaleado). Entrar al recorrido une a la salida en grupo.
Rebufo (`ahorroRebufo` en `fisica.ts`): hasta −30 % de aire a menos de 3 m de otro y nada a 12 m; también
baja el Cw que se envía al rodillo; indicador junto a los vatios y tiempo a rueda. Chat del grupo
(`salas/{sala}/chat`, `ChatGrupo.tsx`) con mensajes rápidos; necesita las reglas nuevas pegadas.

23-10: acompañantes a tu ritmo (`crearAcompanantes` en `bots.ts`: 3 ciclistas que van contigo a tus
vatios, «solo compañía» sin nadie delante o «con rebufo» con uno a 2,7 m), cambiar de circuito al
momento si aún no se ha grabado nada, cámara Detrás / Lado / Arriba (`vistaCamara`, clave
`rodillos.vistaCamara`), barra superior fija (el logo siempre a mano) y cada pantalla se abre desde
arriba. Rodillos sin cadencia (Van Rysel D100): el 0 que mandan con vatios no cuenta, el ciclista pedalea
a 85 rpm si no hay cadencia, y en Ajustes «Vatios y cadencia» se elige la fuente (`rodillos.fuentes`).
TrainingPeaks: pendiente de saber si dan acceso a su API.

25-10: tema oscuro de TriCoach (igual que TrCoach y TriCoach Entrenos, repo `TriCoach-Entrenos`): fondo
pizarra `#0b1220`, paneles `#111c30`, acento cian `#22d3ee` → azul `#3b82f6` (`--degradado`, con texto
oscuro `--texto-sobre-acento`) y verde `#4ade80`. Título «RideCrew by TriCoach» (el nombre sigue siendo
RideCrew), logotipo «Ride» cian + «Crew» blanco + «by TriCoach» verde, e icono RC nuevo en cian sobre pizarra.

25-10: panel del administrador (`components/PantallaAdmin.tsx`, `cuenta/admin.ts`, botón 🛡️ en la
cabecera): cada cuenta publica `fichas/{uid}` (nombre, correo, sesiones, metros, strava, alta, t) y solo
el administrador las lee todas (su uid va escrito en la regla `.read` de `fichas`; también vale
`admins/{uid}: true` puesto a mano en la consola). Plazas de la
app de Strava en `PLAZAS_STRAVA` (10). **Necesita las reglas nuevas pegadas.** El uid sale en «Tu cuenta».

25-10: la web exige cuenta. Sin sesión solo se ve la pantalla para entrar o crear cuenta, y las reglas
piden `auth.provider !== 'anonymous'` en todo. **Necesita las reglas nuevas pegadas.**

25-10: bots en tres tipos. 1) Las 3 grupetas a % del FTP vienen puestas al empezar (clave nueva
`rodillos.grupetas2`, se quitan con la casilla del circuito o con ✕ en el menú). 2) Acompañantes con o sin
rebufo. 3) Triatlón (`crearGrupoTriatlon`): 3 bots con el último a 15 m por delante, a los vatios que elige
el ciclista (se pueden cambiar sin moverlos), con tu CdA y tu peso y sin rebufo entre ellos; el último
lleva un cartel trasero (`ponerCartelTrasero`) con la distancia de rueda a rueda: verde fuera y rojo dentro
de los 12 m de rebufo, gris si van detrás. En desarrollo, `?sincuenta` salta la pantalla de cuenta.

25-10: rodar con amigos de dos formas desde «Amigos rodando ahora»: «A su lado» (cada uno a su ritmo,
como antes) y «Siempre juntos» (`juntosCon` en App): el nodo de la sala lleva `juntos` (uid del amigo,
que da nombre al grupo y entra solo) y `exige` (IF del entreno × intensidad; 0 en libre). Marca el ritmo
el más exigente; los demás van pegados (`pegadoRef`: su punto y su velocidad en pantalla, sin tramos
cronometrados; lo grabado sigue siendo lo pedaleado). Botón «Soltarme». Chat con mensajes de voz
(MediaRecorder, MP4/AAC o WebM, 24 kbit/s, máx. 20 s, en base64 dentro del mensaje: `audio`, `dur`).
**Necesita las reglas nuevas pegadas.**

26-10: 8 entrenos nuevos (VO2Max 30/30 de 4 y 5 bloques; 6 de tempo alto al 84-90 %). Calorías
(`entrenamiento/calorias.ts`, `resumen.kcal`): por pulso con la fórmula de Keytel 2005 si hay pulsómetro en
≥ 70 % de la sesión y el perfil tiene edad y sexo (Ajustes), y si no, kJ / 22 % de eficiencia; las sesiones
de antes siguen con kJ. Strava en el panel: solo cambia la ficha el aparato donde se conectó o
desconectó (`estadoStravaAqui`).

26-10: cruces entre circuitos (`CRUCES` en `circuitos.ts`, dos por vuelta en llano): a 600 m sale el
aviso «🔀 Cruce» con ⬅️/⬆️/➡️ y, al pasarlo, `pasarACircuito` carga el otro (igual que el cambio en meta);
en el 3D, cartel azul 80 m antes y ramales de asfalto. Pegado a otro no se gira. Rendimiento: cada ciclista
pesaba ~515 000 triángulos (zapatillas 65 000 cada una) y el público llevaba las mismas zapatillas.
`enDetalleBajo(fn, factor)` (sdf.ts) genera versiones con vóxeles más gruesos (claves `|lejosN` en la caché);
`Ciclista3D.ponerDetalle` las usa a más de 22 m, a más de 350 m el ciclista no se dibuja, y el público usa
siempre las ligeras. Con 3 grupetas: de 5,7 M a ~1,8 M triángulos por imagen. Cuadro y manillar con factor
1,7-1,8 (con 3 los tubos desaparecen). Las fichas guardan `stravaAtleta` (nombre en Strava).

27-10: el modo demostración solo lo ve el administrador (y en desarrollo). Aviso de altas por correo:
al entrar con una cuenta creada hace < 30 min, la web llama a `/alta` del Worker de Strava con el ID token
(`avisarAltaSiNueva` en `cuenta/admin.ts`); el Worker lo valida con `accounts:lookup` de Google y manda el
correo con el enlace `CORREO` (Email Routing de tricoach.es), `AVISO_DESTINO` y `AVISO_REMITENTE`. Pasos
del usuario en `servidor-strava/GUIA.md`, parte 3.

27-10: `servidor-strava/wrangler.jsonc` para desplegar el Worker con Workers Builds desde GitHub (raíz
`servidor-strava`, `npx wrangler deploy`, `keep_vars`; el secreto de Strava y `AVISO_DESTINO` se ponen a mano
en el panel porque el repositorio es público). Pendiente: que el usuario lo conecte desde el PC (GUIA.md,
parte 4); el Email Routing de tricoach.es y su correo de destino ya están hechos.

31-10: RideCoins (`entrenamiento/ridecoins.ts`): se ganan por minuto según % del FTP (1 / 1,5 / 2), +25 % con
amigos, +20 por entreno completado, +10 primera del día y +25 de racha de 3 días; van en `resumen.monedas` (las sesiones
de antes cuentan 1/min). Tienda (`PantallaTienda.tsx`) con 5 nutriciones (guayaba, geles 30/50 con y sin cafeína) que
suben la velocidad virtual unos minutos (también la distancia grabada y Strava; no se suman; pegado no sirve). Lo
comprado y gastado va en `perfil.despensa` (contadores que solo suben; al sincronizar gana el mayor): **sin reglas
nuevas**. Al terminar: «Finalizar» o «Finalizar y ver estadísticas» sobre una escena SVG animada (`EscenaFinal.tsx`:
cervezas, cama con Strava o fisio). Tienda de material: hecha el 04-11.

01-11: escenas finales rehechas en estilo cinematográfico (siluetas a contraluz, luz cálida, movimientos lentos;
sigue siendo SVG, sin GPU). Gesto de comer: `Ciclista3D.comer()` (3 s; `escena.miComer()`), la mano derecha va a
la boca con un gel naranja (`JineteHumano.posar(…, comer)`). Ojo: `dirMundo` devuelve direcciones de 1 m.

03-11: Elite Bluetooth antiguos (Real Turbo Muin B+; nombre «TM»): anuncian solo CSC 0x1816 y su servicio propio
`347b0001-…`, pero tienen Cycling Power 0x1818. `Potenciometro.opcionesBusqueda` busca también por ese servicio y saca la
cadencia del CSC del mismo aparato. La resistencia no se controla (protocolo propio de Elite): rodar en «vatios libres».

03-11 (2): rodillo por ANT+ FE-C con adaptador USB (`src/ant/rodilloAnt.ts`, WebUSB, vendedor Dynastream 0x0fcf):
vatios/cadencia/velocidad (páginas 16 y 25), ERG (49), pendiente (51), rebufo (50) y peso (55). Sus datos entran como
fuente `ftms`; en el bucle del rodillo manda el ANT+ si está conectado. Solo Chrome en ordenador/Android (no iOS);
en Windows hace falta WinUSB con Zadig. Sin probar con el aparato. En cada tarjeta Bluetooth, «¿No sale tu aparato?
Ver todos» abre la lista con `acceptAllDevices`.

04-11: «⏭ Saltar calentamiento» en la cabecera del entreno guiado (`finCalentamiento` en `entrenamientos/tipos.ts`:
rampas de subida que empiezan ≤ 65 % y bloques ≤ 60 % y ≤ 10′ del principio, hasta 25′; 150 de 151 entrenos lo tienen):
mueve `inicioS` y adelanta las vueltas y bloques que faltan. Giro en los cruces: a 40 m del cruce elegido, `giroCruce`
(App) → `escena.girarEnCruce`: curva de 9 m de radio hacia el ramal con la cámara detrás, fundido a negro
(`.fundido-cruce`) y el cambio de circuito a `CRUCE_CAMBIO_M` (20 m) pasado el cruce; el circuito nuevo aparece desde negro.

04-11 (2): piel negra en iPad: el cargador de glTF de three usa ImageBitmap si el navegador no dice ser Safari (Bluefy)
y WebKit la decodifica en negro; `cargadorGltf()` (recursos.ts) fuerza TextureLoader en iOS. Cruce: al elegir, el aviso
grande se quita (`cruceDecidido`); si se gira queda `.aviso-cruce-mini` con la cuenta atrás y ✕. Escena final: plegada
por defecto con `.resumen-mini` (tiempo, km, W, RideCoins); el panel completo sigue montado (sube a Strava) y se despliega.

04-11 (3): pausa automática (App, clave `rodillos.autoPausa`, casilla en Ajustes): < 15 W y < 10 rpm 5 s seguidos
(en bajada, solo si la bici casi se para) pausa; si la pausó ella, sigue sola con > 40 W. «Tu evolución» en el historial
(`EvolucionVatios.tsx`): mejores 5′/20′/60′ y FTP por mes (12 meses); las sesiones guardan `resumen.mejores` y
`resumen.ftp`, las de antes se calculan desde sus muestras y se guardan en `rodillos.mejoresCache`; al terminar, si el
95 % del mejor 20′ supera el FTP, se propone subirlo. Asistente de primera vez (`AsistenteInicio.tsx`, sin sesiones;
`rodillos.asistenteVisto`). Material en la tienda (`MATERIAL` en ridecoins.ts, `despensa.material`; gratis: bici de ruta,
ruedas de perfil bajo y casco de ruta; lo que ya se llevaba se regala con `regalarMaterial`); en el editor sale 🔒 con el
precio y se compra y pone en un solo cambio.
Bicis en las subidas (`SUBIDA_BICI` en fisica.ts, sobre los vatios desde el 2 % y entero desde el 5 %): ruta +0,5 %,
escaladora +1 %, aero −1 %, cabra −3 %. A 250 W y 75 kg: llano 38,6 / 38,5 / 39,3 / 41,0 km/h; al 7 %: 14,4 / 14,6 /
14,2 / 13,9 km/h (ruta / escaladora / aero / cabra).

05-11: «⏭ Saltar bloque» en los mandos del entreno (`saltarBloque` → `saltarHasta(fin)` en App, el mismo que usa
«Saltar calentamiento»: mueve `inicioS`, recorta el bloque a medias y adelanta vueltas y bloques). Pulso por zonas
(`colorPulso` en avatar.ts, % de `fcMaxima`: azul <60, verde <70, amarillo <80, naranja <90, rojo <97, morado);
FC máxima en Ajustes (`perfil.fcMax`, se valida en `edadSexo`; sin ella, Tanaka con la edad o 190). Sobre la gráfica del
entreno, vatios reales (media de 5 s) y pulso (40-100 % de la FC máx.) de `trazaRef` (App); al tocarla se amplía.

05-11 (2): pestaña «❤️ Análisis de frecuencia cardiaca» en el resumen (`entrenamiento/analisisFc.ts` +
`components/AnalisisFrecuencia.tsx`; solo con pulso en ≥ 70 % y ≥ 10 min). Series: los bloques principales
(`resumen.bloques`) con el mismo objetivo (±4 %) y duración (±15 %); el grupo más numeroso (≥ 3); por serie, pulso medio
de la segunda mitad; regresión lineal frente al nº de serie con prueba t de la pendiente (p < 0,05); recuperación
= lo que baja el pulso entre 50 y 65 s después de un bloque seguido de descanso; desacople Pa:Hr primera/segunda
mitad. Sin series: desacople aeróbico de toda la sesión (≥ 20 min). Veredicto (muy bien / bien / atención / fatiga) y
recomendaciones; `resumen.fc` (clave «W×s» y vatios por pulsación) para comparar con la próxima vez que se haga lo
mismo. Probado con la sesión del 04-11 (20 series de 2′ a 216 W: deriva +0,3 ppm, no significativa, desacople 0,3 %).
La gráfica de pulso de Strava va por km (en las subidas virtuales se va lento y se aprietan los minutos); la del
Garmin, por tiempo: los datos son los mismos.

05-11 (3): editor de entrenamientos: «Potencia en: Vatios / % del FTP» (`rodillos.editorUnidad`; en vatios se escribe con
el FTP de ahora y se guarda en % con un decimal) y duraciones en minutos + segundos (`Duracion`, mínimo 5 s).

09-11: recorrido en el móvil (≤ 760 px de ancho o tumbado con ≤ 520 px de alto): a la vista solo Empezar/Pausa, «☰ Más»,
Nutrición y Terminar; el resto (bots, fantasma, cámara, circuito, sensores, entreno, salir) en `.hud-botones-extra`, que se
abre con «☰»; tumbado, solo iconos (`.etiqueta-boton`). Selector de entrenos: `max-height: 100dvh`, `.selector-lista` con
`min-height: 0` y `touch-action: pan-y` (el recorrido tiene `touch-action: none` y la lista crecía sin límite).

12-11: ERG por ANT+ que a veces no cambiaba (amigo del Elite antiguo, entreno «CX W10»: se quedaba en 420 o 295 W).
`RodilloAnt` mandaba cada orden (mensaje confirmado 0x4F) sin mirar si llegaba y la de viento y la de pendiente seguidas.
Ahora van en cola de una en una, se espera el evento del canal (0x40: 0x05 llegó, 0x06 falló → se repite, 0x1F canal
ocupado), 1 s sin respuesta → reintento (máx. 3), y la orden en vigor (ERG o pendiente + viento) se repite cada 2 s.

13-11: protección del ERG (App, bucle del rodillo; amigo nuevo con picos y el rodillo bloqueado): pausado, sin empezar o
con < 45 rpm (sin cadencia: < 40 % de los vatios) 2,5 s seguidos, se manda el 40 % del objetivo (mín. 60 W); con ≥ 60 rpm
1,5 s vuelve al objetivo en una rampa de 8 s. Grupeta de 230 W que no se iba: no era un fallo, la cabra (CdA ×0,83) con el
rebufo pleno dentro del grupo (−30 %) a 155 W va a 38,9 km/h y la grupeta (CdA 0,29 × 0,88) a 230 W, a 39,0 km/h.

13-11 (2): «Compartidos»: los entrenos de otros solo salen en esa carpeta (y en la pestaña «👥 Compartidos» del selector
del recorrido), con la etiqueta de la categoría que les puso el autor (`EtiquetaCategoria`) y filtro por etiqueta; en las
carpetas de categorías solo el catálogo y los míos. 🗑️ en la tarjeta y en la ficha: el autor quita los suyos (le siguen
quedando en sus entrenos) y el administrador borra cualquiera (`borrar(clave)` en compartidos.ts; regla `.write` de
`compartidos` con el uid del administrador o `admins/{uid}`). Reglas pegadas por el usuario el 15-11: funciona.
Amigo del Elite Suito-T con pedales Favero: pendiente de saber el modelo (los bePRO solo tienen ANT+; los Assioma, una
sola conexión Bluetooth a la vez).

13-11 (3): borrar mis entrenos desde las carpetas (🗑️ en la tarjeta y en la ficha; `onBorrarPropio` → `guardarPropiosCompartidos`,
que también los quita de Compartidos). Bluetooth: «Error de Bluetooth (2)» en el rodillo y el pulsómetro a la vez (amigo del
Suito-T): al abrir la web se reconectaban todos a la vez (`reconectarRecordado`). Ahora las conexiones van por turnos
(`enTurno` en SensorBle.ts), la primera se reintenta hasta 3 veces (1,5 s y 3 s) y el mensaje dice que cierre otras apps.

14-11: no llegó el correo de alta de «José aita de aitor» (sí llegaban otros; no estaba en no deseado). La web lo
intentaba una sola vez y con el reloj del aparato (< 30 min). Ahora `avisarAltaSiNueva` reintenta a los 20 s y 2 min y
usa 24 h en el aparato (el Worker sigue mirando 30 min con la hora de Google). Además, en el panel 🛡️: «🆕 N cuentas
nuevas desde tu última visita» e insignia en cada fila (`adminVistoEn`/`marcarAdminVisto`, clave `rodillos.adminVisto`;
la primera vez, las de 3 días) y un globo rojo con el número en el botón 🛡️ de la cabecera.

17-11: el análisis de pulso comparaba los descansos de 4′ en «Tempo alto progresivo 3×12′»: sus series son rampas
(84→90 %) y `apuntarCortes` (App) solo tomaba bloques constantes, así que el «más duro» eran las recuperaciones. Ahora
las rampas cuentan por su media (fuera la primera, la última y las que empiezan o acaban < 85 % del máximo). Cambia en
9 de 151 entrenos (todos a mejor). Las sesiones ya guardadas se quedan con sus bloques.

17-11 (2): amigo del Suito-T: ya conecta a la primera y no se desconecta. En una serie larga los vatios oscilaban
(objetivo 175-200, veía 130-190-145). Por si era la protección del ERG con una lectura suelta de cadencia baja, ahora
solo salta con < 45 rpm **y** < 70 % del objetivo (o pausado). Pendiente: si vuelve a pasar, captura del Registro
(¿sale «ERG: cadencia muy baja…»?); si no sale, es el ERG del propio rodillo.

18-11: Eric (Elite ANT+, Chrome en Mac) a menudo abre la web «como nuevo»: el navegador pierde lo guardado (localStorage +
IndexedDB; sospecha: Chrome con «borrar datos de sitios al cerrar» o desalojo por espacio). La nube lo recuperaba, pero:
1) el asistente de primera vez salía antes de terminar la sincronización y, al poner FTP y peso, el perfil «nuevo»
(perfilT = ahora) pisaba el de la nube; 2) `iniciarLogrosVistos([])` con el historial aún vacío hacía que al acabar se
celebrasen todos los logros («Primera pedalada»). Ahora: el asistente espera a que acabe la sincronización (mientras,
«☁️ Recuperando tus datos de la nube…»), `logrosNuevos(lista, idEsta)` solo celebra lo que consigue esta sesión, y se pide
`navigator.storage.persist()`. Pendiente: que Eric mire el ajuste de Chrome.

19-11: logros de madrugada (idea de un deportista que sube al rodillo a las 4:00): «Tempranero» (< 7:00, era «Madrugador»,
mismo id), «Antes que el gallo» (< 6:00), «Trasnochado» (< 5:00) y «El más madrugador» (15 sesiones antes de las 7:00, con
progreso) e «Insomnio de campeón» (15 antes de las 5:00). Cuentan las sesiones empezadas desde las 3:00 (`antesDe`).
`VERSION_LOGROS` = 4.

21-11: «🗓️ Tu semana con TriCoach» (`entrenamientos/tricoach.ts`): las sesiones de bici que el entrenador marca
«🏠 Rodillo» en TriCoach Entrenos salen en una carpeta de Entrenamientos y en la pestaña del selector del recorrido.
Conectar una vez: `conectar()` abre `entrenos.tricoach.es/?vincular=ridecrew&vuelta=…`, el deportista pulsa «Permitir»
y vuelve con `#tricoach=<token>` (`VINO_DE_TRICOACH`, token en `rodillos.tricoach`, solo en este navegador). Se piden
con `GET entrenos.tricoach.es/api/ridecrew/semana` (Bearer): bloques en orden con vatios exactos → `aBloques` los pasa a %
del FTP de RideCrew (vatios exactos) y agrupa «A B A B…» en intervalos; categoría con `categoriaSegunIntensidad`. Caché
de la semana en `rodillos.tricoachSemana` (se tira el lunes, hora de España). «👥 Pasar a Compartidos» las comparte con
`origen: 'tricoach'` (etiqueta «Entreno de TriCoach» y filtro en Compartidos). **Sin reglas nuevas.**
En el iPhone (RideCrew en Bluefy, Entrenos en Safari) la redirección no sirve: **código de 6 letras** que da Entrenos
(«Conectar RideCrew») y se escribe en la carpeta (`conectarConCodigo` → `POST /api/ridecrew/canjear`).
Las llamadas van como POST de texto (sin preflight) y prueban dos direcciones del mismo Worker: entrenos.tricoach.es y,
si no llega (Bluefy en el iPhone de Jesús: «No se puede contactar»; Safari sí llegaba), `tricoach-entrenos.jfer-luna.workers.dev`.
Arriba de Compartidos, escaparate fijo «Entrenos de TriCoach» (`.escaparate-tricoach`): filtra los suyos y enlaza a tricoach.es.
21-11 (2): logro «🏅 Entrenado por TriCoach» (5 entrenos de TriCoach completados: `resumen.tricoach`, contado en
`logrosSesionRef.tricoach` al completar uno con `origen: 'tricoach'`; `VERSION_LOGROS` = 5) y sello en la escena final
(`SelloTricoach` en ResumenEntreno: logo «TriCoach» y «¡Sesión de TriCoach completada!», enlace a tricoach.es).

21-11 (2): estrellas invitadas en el menú 🤖 Bots («⭐ Estrellas invitadas», un toque pone y otro quita): Pogačar (maillot de
campeón del mundo: `avatar.arcoiris` → uniforme `uArcoiris` del sombreador del maillot, rayas en pecho, espalda y puños;
casco amarillo, bici blanca) y Sanders (equipación verde, cabra, lenticular, casco aero). `ESTRELLAS`/`crearEstrella`/
`recolocarEstrellas` en bots.ts: 400 W (47 y 50 km/h en llano), salen 150 m detrás y cada 10′ rodando vuelven a salir
detrás para adelantarte. El dorsal lleva su nombre. Sin logotipos de patrocinadores.

22-11: 🎙️ voz con los amigos (micro abierto, `multijugador/voz.ts` + `components/PanelVoz.tsx`, abajo junto a los emojis;
solo dentro de la salida). WebRTC en malla (llama el de uid menor), STUN de Google, sin TURN todavía. Encuentro por
Firebase: `salas/{sala}/voz/{uid}` (presencia con onDisconnect, `mudo`) y `salas/{sala}/vozSenales/{para}/{id}` (oferta,
respuesta, ice; quien recibe lo lee y lo borra). Micro con cancelación de eco y ruido; 🎙️/🔇 silencia; se ve quién habla
(AnalyserNode). Al cambiar de circuito cuelga y vuelve a conectar sola. Probado: 3 aparatos en memoria y 2 con el
emulador de Firebase y las reglas (14 casos de reglas). Reglas pegadas por el usuario el 22-11; falta probarlo entre dos casas. Si alguien no conecta
nunca (redes de empresa, algunos datos móviles), haría falta TURN (Cloudflare Realtime TURN, credenciales por el Worker).

22-11 (2): 📻 radio en el recorrido (`musica/radio.ts` + `components/MenuRadio.tsx`, botón junto a 🤖 Bots): 6 estilos
(Reguetón, EDM, Rock clásico, Éxitos actuales, Heavy metal, «Estilo GTA» = G-funk de la costa oeste + synthwave; la música
de los juegos de verdad no, tiene derechos). Emisoras reales de internet elegidas en Radio Browser (más votadas, HTTPS,
sin anuncios si se puede); se pide la dirección al día con `/json/url/{uuid}` (de1/nl1/at1, CORS abierto) y, si fallan
todas, busca otra por etiqueta. Se dice qué emisora suena; «🔀 Otra» pasa a la siguiente del estilo. Fundido de 2 s y
bajar la radio cuando habla un amigo por el micro (no en iOS: el volumen de una web no se puede tocar). 🎛️ DJ automático
(`DjAutomatico`, clave `rodillos.radioDj`): ≥ 88 % del FTP 5 s → EDM; < 75 % 45 s seguidos → tu emisora; mínimo 90 s en
cada una (las 30″/30″ no la cambian). Sin reglas nuevas. El usuario confirma el 22-11 que la radio funciona perfectamente.

21-11 (3): la conexión con TriCoach va con la cuenta (`perfil.tricoach`, se sincroniza con el perfil; sin reglas nuevas):
al conectar en un aparato sale en todos (la app instalada en el PC de Jesús no tenía el token del otro navegador). En
TriCoach Entrenos, las sesiones de RideCrew («… · rodillo» en Strava) solo se emparejan con el entreno del mismo título. Confirmado por el
usuario el 22-11: la carpeta ya sale en el portátil y el emparejamiento es correcto.

23-11: Tacx por «FE-C sobre Bluetooth» (amigo con Tacx Flow Smart 2020: Zwift y MyWhoosh le hacen ERG, RideCrew no lo
encontraba porque solo buscaba FTMS 0x1826). `RodilloFtms` busca también el servicio Tacx `6e40fec1-…` y nombres «Tacx»;
si no hay FTMS usa FEC2 (notificaciones: páginas 16 y 25 → velocidad, cadencia, vatios) y FEC3 (órdenes: mensaje ANT
`A4 09 4F 05 <página> XOR`; páginas 49 ERG, 50 viento/rebufo, 51 pendiente). Misma tarjeta «Rodillo inteligente». Sin
probar con el aparato.

23-11 (2): sitios para parar (idea de los amigos de Jesús): una ⛽ gasolinera, una ☕ cafetería, un 🍺 bar y un 💆 fisio por
circuito (`recorrido/paradas.ts`, `PARADAS`; en la sierra en los tramos suaves: en rampa el talud tapaba el edificio).
Edificios sencillos en `escena.crearParadas` (lado derecho salvo agua; sin vallas, árboles ni casas encima: `sinParadas` y
`enLago`). Aviso a 600 m «Parar / Seguir» (`AvisoParada`, como el de los cruces); al elegir parar, el ciclista va al
arcén (`escena.irAlArcen`) y al llegar sale la pantalla de dentro (`DentroParada`) con el menú: se paga con RideCoins y se
toma al momento, sustituye al efecto que hubiera (`comprarEnParada` en App). Menús en `NUTRICION` con `parada`
(fuera de la tienda: `NUTRICION_TIENDA`): helado «Mas y Von» 70 (+5 %, 8′), bebida energética + donut 95 (+6 %,
12′), refresco de cola + pincho de tortilla 85 (+5 %, 10′), café + tostadas 80 (+5 %, 10′), masaje de piernas 60 (+3 %,
20′; antes 90). Sin marcas (ni Maxibon ni Red Bull ni Coca-Cola). El entreno, el ERG, el tiempo y los km siguen; al salir el ciclista
está donde le toca por lo pedaleado. Pegado a otro no se para. Sin reglas nuevas.
23-11 (3): «⬆️ Seguir» no quitaba el aviso (solo ponía «no parar»): ahora `seguidoEn` (App) lo esconde hasta pasar
ese sitio (vuelve en la vuelta siguiente); «Seguir sin tomar nada» también olvida la parada.
Botón de salir según el sitio (`salir` en `INFO_PARADA`: «Seguir sin masaje» en el fisio). El emoji 🪙 sale como un
cuadrado en Windows 10: en pantalla va `<Moneda />` (components/Moneda.tsx, moneda dorada con «R» en CSS, `.moneda`).
23-11 (4): RideCoins de regalo para que el administrador lo pruebe todo: `despensa.regalo` (contador que solo sube, se suma al
saldo; al sincronizar gana el mayor). Los primeros 10.000 se ponen solos tras sincronizar; más con «🎁 Añadirme 10.000» en la
tienda (solo `soyAdmin`). Sin reglas nuevas.

23-11 (5): 5.º circuito, «Velódromo Juan sin cabra» (`id: 'velodromo'`, `paisaje: 'velodromo'`, sala `velodromo`; las reglas
ya valen para cualquier sala): óvalo de 1 km (`forma.ovalo`: rectas de 200 m y curvas de radio ~95 m, en `trazadoDe`), llano.
En escena.ts (`this.ovalo`): peralte en las curvas (`prepararVelodromo`/`alzado`: ~22°, el borde de dentro a ras y el de
fuera sube; lo usan `cinta` y `puntoEn`, así que ciclistas y cámara van sobre él), pista de hormigón liso con franja azul
y líneas negra/roja/azul, valla azul con carteles, gradas con público instanciado, focos y el nombre en lo alto
(`crearPistaVelodromo`, `crearGradasVelodromo`); sin quitamiedos, taludes ni público de meta; terreno llano dentro y nada
de árboles ni casas a < 55 m (`distanciaOvalo` en `enLago`). Salidas: dos cruces en la recta de enfrente (km 0,46 y
0,54, a los otros 4 circuitos; sin valla ni gradas ahí) que solo se abren cada 5 vueltas dadas dentro
(`salidaCadaVueltas`, `inicioCircuitoRef` en App); aviso «🏟️ Vuelta N · salida en M vueltas» (`.aviso-velodromo`).
Entradas: un lado libre de un cruce de cada circuito (Lago km 1 y Ribera km 18,5 izquierda; Sierra km 12 izquierda;
Faro km 11 derecha). Prueba: `pruebas/velodromo.html?s=…&v=trasera|lateral|cenital`.

23-11 (6): 〰️ horquilla (idea de Jesús: en la calle un 8×4′ a 240 W se hace a 230-250 W con media 240). `horquilla` (W: 5, 10,
15 o 20, `HORQUILLAS`) en los bloques constantes y en la parte dura de las series (editor: «〰️ Horquilla No/±N W»; se
comparte, `validar` en compartidos.ts) y en `Tramo`. Para cualquier entreno (también el catálogo), en los mandos del
entreno del recorrido «〰️ Sin horquilla / Horquilla ±N W» (clave `rodillos.horquilla`): `desplegar(bloques, horquillaGeneral)`
la pone en los tramos constantes de ≥ 1′ y ≥ 76 % del FTP (la del bloque manda). `oscilacionW(tramo, t)` (tipos.ts): puntos
cada ~18 s alternando arriba y abajo (semilla = inicio del tramo), unidos con rectas, empieza y acaba en el objetivo, nunca
pasa de ±N y la media del tramo es exactamente 0; App la suma a `objetivoW` (el ERG la recibe cada segundo). En el panel:
«〰️ media 240 W (±10)». El TSS planificado no cambia.

24-11: regalar RideCoins a otras cuentas (Jesús, para un amigo nuevo que va a probar la web): en el panel 🛡️, columna
«RideCoins» con «🎁 +10.000» (`regalarMonedas`, transacción en `regalos/{uid}` = total regalado, solo sube). Cada cuenta lo
escucha (`escucharMisRegalos`) y se suma a su saldo en App (`regaloNube`), al momento. Reglas: `regalos` lo lee el
administrador, cada `$uid` lo lee su dueño y solo escribe el administrador. Reglas pegadas por el usuario el 24-11: funciona.
24-11 (2): borrar una sesión en el historial no tocaba el ranking (`totales/{uid}`): ahora `Historial` avisa (`onBorrado` →
`versionHistorial`) y, sin sesiones, se publican totales a 0, pero solo con la nube ya sincronizada (`sync.tipo === 'ok'`).
Cuentas de prueba: el administrador no puede borrar datos de otros desde la web; se borran a mano en la consola de Firebase
(`totales`, `fichas`, `usuarios`, `regalos` con su uid, y la cuenta en Authentication).
24-11 (3): «🗑️ Borrar cuenta» en el panel 🛡️ (`borrarCuenta` en admin.ts): pone `bloqueados/{uid}: true` y borra de una vez
`totales`, `usuarios`, `fichas`, `regalos`, sus `records` y sus `compartidos`. Reglas: `totales`, `records`, `usuarios` y
`fichas` solo dejan escribir al dueño si no está bloqueado, y al administrador solo borrar; `bloqueados` lo escribe el
administrador y cada uno lee el suyo. Al entrar con una cuenta bloqueada sale un aviso y se cierra la sesión
(`cuentaBloqueada`). La cuenta de Authentication queda (no se puede borrar la de otro desde la web). Reglas probadas en el
emulador (10 casos). **Necesita las reglas nuevas pegadas.**
25-11: «Error de Bluetooth (2)» en iPhone/iPad con Bluefy en todo (KICKR CORE de Raúl, Suito y pulsómetro de José; en
ordenador iba bien). Causa probable: conexiones GATT «viejas» que iOS da por conectadas (de antes de recargar la web o de
un intento fallido) y responden 2 a todo; los reintentos se hacían sobre la misma conexión sin soltarla. Ahora (SensorBle):
si al conectar `gatt.connected` ya es true se suelta antes; ante un error nativo (número suelto, `esErrorNativo`) se suelta
del todo antes de reintentar (`soltar`); al fallar siempre se llama a `disconnect()`; en iOS no hay reconexión automática
con `getDevices` (`esIos`); la búsqueda del aparato recordado ya no mezcla `namePrefix` con el nombre. Probado con un
Bluetooth simulado que se comporta así (la versión anterior daba los mismos mensajes del Registro). Falta confirmarlo con
José y Raúl.
25-11 (2): no era eso (el iPad de Jesús seguía igual): el aviso salía sin «No se pudo conectar con…», o sea que fallaba
`requestDevice` (la búsqueda), no la conexión. Desde el 23-11 (Tacx) el rodillo buscaba también por el servicio de 128 bits
de Tacx y por `namePrefix`, y Bluefy rechaza esa búsqueda con «2». En iOS (`esIos`) el rodillo vuelve a buscar solo FTMS
(igual que antes del 23-11) y el potenciómetro solo Cycling Power (sin el servicio de Elite). Los Tacx sin FTMS y los Elite
antiguos solo se encuentran en ordenador/Android. Pendiente: confirmación de Jesús en su iPad.
25-11 (3): seguía fallando en todo, también el CSC (búsqueda sin tocar): Bluefy rechazaba `requestDevice` con «2» fuera cual
fuera el aparato. Otros proyectos con Bluefy: los códigos cortos en número (0x1826) fallan y con el código completo en texto
funcionan, y un número suelto puede ser el estado del Bluetooth de iOS (2 = aún no listo). Ahora en iOS (SensorBle):
`buscar()` manda las opciones con `uuidCompleto` (00001826-0000-1000-8000-00805f9b34fb) y, si rechaza con un número,
reintenta 2 veces (1,2 s) y la última sin `optionalServices`; y `configurar` recibe el servidor envuelto
(`servidorConCodigosCompletos`) para pedir servicios y características con el código completo. En ordenador, igual que
antes. Probado con un Bluefy simulado que rechaza los códigos cortos (la versión anterior daba el mismo error de la captura).
25-11 (4): Eric «otra vez sin datos». Fallo encontrado: con el navegador sin datos (le pasa a menudo), el efecto que regala
el material que ya se llevaba (`regalarMaterial`) llamaba a `cambiarPerfil` ANTES de terminar la primera sincronización y
ponía `rodillos.perfil.t` = ahora, así que `Nube.sincronizar` veía el perfil por defecto como «más nuevo» y lo SUBÍA encima
del de la nube (FTP, peso, ciclista, edad…; el historial no se pierde: se junta, y la despensa gana el mayor). Ahora la
primera sincronización usa la fecha del perfil al abrir la web (`perfilTAlAbrir`) y el regalo de material espera a
`sync.tipo === 'ok'`. Lo que ya se pisó en la nube no se puede recuperar: Eric tiene que volver a poner FTP, peso y ciclista.
25-11 (5): **quedadas** (idea de Jesús). Cada circuito es una quedada: `salas/{sala}/quedada` = { anfitrion, nombre, modo
'juntos'|'libre', suministros, cambio (hora del aparato: con serverTimestamp llega dos veces), s } (useSalida: `quedada`,
`serAnfitrion(nueva)`, `cambiarQuedada`). Anfitrión: el creador de la salida programada (`creadorProgramadaRef` en
`entrarProgramada`) o, si falta, el de uid menor de los presentes; solo en el circuito → quedada nueva (juntos, sin
suministros). Con alguien más (`enQuedada`): por defecto todos juntos, tira el de más `vp` (velocidad que llevaría él solo,
publicada en su nodo; todos calculan lo mismo con los datos publicados) y los demás van pegados (`liderJuntosRef`, el mismo
mecanismo de «Siempre juntos»), sin rebufo (`sinRebufoRef`). «Soltarme» → `suelto` (hasta que reagrupen). Mandos del
anfitrión (`.panel-quedada`): «🏁 ¡Carrera libre!» (cada uno con sus vatios y rebufo, salen del mismo punto), «🤝 Reagrupar»
(todos al punto del que va en cabeza, `s`) y «🍬 Suministros sí/no». Geles, tienda y paradas solo con `suministrosOk` (sin
quedada, siempre). Aviso grande para todos (`.aviso-quedada`, 7 s). Reglas: `quedada` la escribe su anfitrión o quien se
pone de anfitrión; `vp` y `suelto` en los ciclistas (si no están pegadas, el nodo se publica sin ellos). Probado: reglas en el
emulador (11 casos) y compilación; falta probarlo entre varios. **Necesita las reglas nuevas pegadas.**
25-11 (6): Eric: «pantalla negra al empezar un entreno» tras publicar las quedadas. No se reproduce aquí (probado con el
emulador de Firebase y cuentas de prueba: empezar, retomar sesión a medias, elegir otro entreno al reabrir, dos cuentas a la
vez). Añadido `ProteccionErrores` (main.tsx): si React falla al pintar, en vez de negro sale el error y «Recargar» (para la
captura). Arreglado: al entrar en una sala, durante 4 s no se decide el anfitrión (`dentroDesdeRef`; antes, la lista aún no
había llegado, parecía estar solo y le quitaba el mando al que ya estaba y reiniciaba la quedada), y «¡Reagrupados!» solo se
anuncia si venía de carrera libre. **Prueba con el emulador** (solo en desarrollo): `firebase emulators:start --only
database,auth` (auth 9099, database 9123, proyecto ciclismo-amigos, reglas de firebase/) y abrir `http://localhost:5173/?emulador`
(firebase.ts conecta al emulador); las cuentas de prueba se crean con `accounts:signUp` del emulador de auth.
25-11 (7): la causa de la pantalla de Eric (captura: ventana de la app instalada vacía, ni cabecera): al publicar, GitHub
Pages borra los archivos de la versión anterior; con la página vieja aún guardada (caché de ~10 min) o la web abierta de
antes, al pedir una pieza que ya no existe (`VistaRecorrido` es `lazy`: se descarga al pulsar «Empezar») la web se quedaba
vacía. Hoy se publicó muchas veces. Ahora `index.html` (script en línea) recarga sola con `?v=` si falla un archivo de
`/assets/` o salta `vite:preloadError` (como mucho una vez cada 30 s, `rodillos.recargaVersion` en sessionStorage) y, si a
los 15 s no ha arrancado, enseña «RideCrew no ha terminado de cargar» con un botón; `ProteccionErrores` también recarga ante
un fallo de importación. Probado quitando el archivo principal: recarga una vez y luego enseña el botón.
25-11 (8): Eric: «tu primer tiempo» en subidas ya hechas. Mis marcas personales solo estaban en el navegador
(`rodillos.records`); ahora, tras sincronizar, `recuperarMisMarcas()` (records.ts) las rehace con mis filas de
`records/{circuito}/{segmento}/{uid}` (se queda la mejor). Probado con el emulador. El fantasma (mejor vuelta) sigue solo en
el navegador. Diagnóstico de Eric: la VPN no borra nada (cambia la IP, no el almacenamiento); sospecha principal: el portátil
es del trabajo y Chrome está gestionado por la empresa (política que borra datos al cerrar o cookies «solo de sesión»), o se
abre RideCrew desde perfiles de Chrome distintos (él y su mujer). Mirar `chrome://policy` y `chrome://management`.

26-11: la conexión con Strava va con la cuenta (Jesús tuvo que conectarla otra vez en el iPhone; a Eric se le borraba con
los datos del navegador): `usuarios/{uid}/strava` = { refresh, atleta, atletaId, t } o { desconectado: true, t }
(`strava/stravaNube.ts`, `sincronizarStravaConNube` en App; gana el `t` más reciente, `rodillos.strava.t`). Conectar,
renovar el token al subir y desconectar se mandan a la nube (`establecerEspejoStrava`); la casilla de subida automática es de
cada aparato. Solo la lee su dueño (el administrador no). Probado: reglas en el emulador (9 casos) y dos aparatos con el
emulador (el nuevo la recibe; desconectar en uno desconecta en todos). **Necesita las reglas nuevas pegadas.**
Cabecera: el botón de la pantalla en la que se está (🛡️, cuenta o Ajustes) sale en verde (`.en-pantalla`); antes el de la
cuenta estaba siempre en verde.

26-11 (2): revisión del engranaje y plan para crecer a 100+ ciclistas gratis (Firebase Spark: 10 GB/mes de descarga,
100 conexiones; el 26-11 iba por ~200 MB/semana). **Sin reglas nuevas.**
1) `Nube.sincronizar` ya no lee `usuarios/{uid}` entero (bajaba las muestras de todas las sesiones en cada apertura): lee
perfil, propios, historial y borrados; las muestras solo de las sesiones que falten (`bajarEntreno`).
2) Varias cuentas en el mismo navegador (matrimonio en el mismo ordenador): `cuenta/cambioCuenta.ts`. `rodillos.cuenta` =
uid dueño de lo guardado. «Cerrar sesión» (`cerrarSesionSegura` en App) sincroniza y comprueba que todas las sesiones de
aquí están en la nube (si no hay red, no cierra; máx. 25 s), y con una sesión a medias tampoco; luego `signOut`,
`vaciarDatosPersonales` (claves `PERSONALES` + `rodillos.fantasma.*` + IndexedDB del historial; lo del aparato se queda) y
recarga. Si entra una cuenta distinta de la dueña, se vacía y recarga antes de sincronizar; totales, ficha y Strava no se
publican mientras la dueña no sea la cuenta. Sin dueña (navegador nuevo, vaciado o de antes) el perfil local nunca gana al
de la nube (`perfilT = 0`). **Fallo grave arreglado**: el regalo de material (`regalarMaterial`) corría en la pantalla de
entrar (sin cuenta), ponía `rodillos.perfil.t` = ahora y, al entrar en un navegador nuevo o vacío, el perfil por defecto
(FTP 200, peso 75) pisaba el de la nube: probablemente lo que le pasaba a Eric.
3) Entrenos propios borrados: `borrados/p_{id}` (`apuntarPropiosBorrados`, pendientes en `rodillos.propiosBorrados` hasta
subirlos con `subirPropios`); `recibido` (Weekend Warriors) más nuevo que el borrado lo deja volver.
4) Compartidos: caché en `rodillos.compartidosCache`; en directo solo en Entrenamientos/crear; al rodar, la guardada (o
una lectura si no hay).
5) Con la web oculta 2 min y sin rodar, `goOffline` (vuelve con `goOnline`).
Probado con el emulador: navegador de antes, dos aparatos, borrar propio, sin internet, Ana → Beto → Ana, dueña distinta
(11 casos) y la caché de compartidos.

26-11 (3): José (iPad, Bluefy; ya conecta tras el arreglo de los códigos completos) perdía rodillo y banda a la vez al
tomar un desvío: cada cambio de circuito (`key={circuitoId}` en App) desmontaba `VistaRecorrido` y la escena destruía
el WebGLRenderer y forzaba la pérdida del contexto, y la nueva creaba otro (pico de memoria y trabajo en iOS). Ahora el
motor se reutiliza (`tomarMotor`/`dejarMotor` en escena.ts: queda 8 s guardado al destruir; solo con el mismo suavizado y
sin contexto perdido; si nadie lo recoge, se libera como antes; los mapas de sombras se sueltan a mano). Probado: 8 cambios
seguidos sin contextos nuevos y memoria estable. **Arreglado también**: el velódromo rompía el recorrido (`infoSubidas`
sin subidas → `SUBIDAS[0]` undefined); ahora `proxima: null` y el perfil dice «Circuito llano». Pendiente: que José
confirme si ya no se cae el Bluetooth en los desvíos (y si reconectó solo o pulsando).

26-11 (4): feedback de la sesión de Jesús con Dani (voz, radio con la voz, chat, juntos y quedada: bien). Cambios:
menús de Bots/Radio/Circuito se deslizan si no caben (`.menu-bots` con `max-height` y scroll) y van por encima de la
quedada (`.hud-arriba` z-index 7); quedada y «juntos» en una sola columna `.barra-grupo` dentro de `.hud-medio` (justo
debajo de la barra en iPad/PC; en el móvil, fija abajo encima de Chat/Hablar, con los mandos del anfitrión plegados tras
«⚙️», `mandosQuedada`); el chat va en `.hueco-chat` (crece hacia arriba sin alargar la fila de abajo: el panel del Grupo
ya no se mueve); los demás ciclistas sin cadencia (D100) se dibujan pedaleando a 85 rpm si dan vatios. Anfitrión de la
quedada: cualquier cambio automático espera 6 s (`decisionAnfitrionRef`) y quien era anfitrión y vuelve tras un corte
(< 5 min, `anfitrionHastaRef`) recupera el mando; quien lo heredó (`heredadoRef`) no lo reclama. Paradas comprobadas: 4
por circuito y ninguna en el velódromo. Los km de «juntos»: el punto del circuito sigue al grupo (pegado o reagrupado)
pero lo grabado es lo pedaleado, por eso las vueltas no cuadran con los km. Los Favero de Daniel (¿aparato?, ¿salían en la lista?). Móvil: en una salida
la fila de botones de arriba (con 📻) no cabía ni saltaba de línea y ensanchaba toda la capa (entreno y Grupo se salían por
la derecha): `.hud-capa` con `grid-template-columns: minmax(0, 1fr)`, `.hud-botones` con `flex-wrap` y, en ≤ 520 px, la
zona central con `flex-wrap` (entreno arriba, Grupo en su línea) y cada fila del Grupo en dos líneas.

26-11 (5): paneles plegables en el recorrido (idea de Jesús): entreno y Grupo con flechita (`usePlegado` en
VistaRecorrido, clave `rodillos.plegado.{entreno|grupo}`; sin elegir, plegados en el móvil y desplegados en iPad/PC).
Entreno plegado = una línea: objetivo de ahora (color según cumplimiento) · «en 1:45 → 5′ a 170 W» (`durBloque`); Grupo
plegado = «◂ 👥 Grupo (N)».

26-11 (6): Favero de Daniel: los buscaba en «Sensor velocidad/cadencia» y no salían (los Assioma solo se anuncian
como potenciómetro, Cycling Power; además admiten una sola conexión Bluetooth). Van en «Potenciómetro» (vatios y cadencia)
y, en Ajustes → «Vatios y cadencia», vatios del rodillo y cadencia automática o de los pedales. Los textos de las
tarjetas lo dicen ahora (`tarjetas` en App).

26-11 (7): mensajes rápidos del chat nuevos (los eligió Jesús; `RAPIDOS` en ChatGrupo.tsx).
Son iguales para todos (van en el código); quien tenga la web abierta desde antes de las 17:29 del 26-11 ve los antiguos
hasta recargar.

26-11 (8): el velódromo iba a saltos. Dibujaba ~10,6 M de triángulos por imagen (el Lago, ~1,7 M): la vegetación con modelos
reales (~4000 árboles con sombra, `vegetacionReal`) se dibuja a < 260 m del ciclista, y en una pista de 1 km eso es toda la
vuelta a la vez (detrás de las gradas, que la tapan). En el velódromo ya no se pone (quedan los árboles sencillos lejanos)
y el público de las gradas lleva menos caras (60 en vez de 84; son ~8500). Ahora ~1,7 M, como el Lago.

29-11: arreglos tras el feedback de José (iPad básico, iPadOS 27.0.1, cascos de transmisión ósea Bluetooth). 1) Radio: en
iOS un solo reproductor (`sonar` usa el mismo `audio`; antes el nuevo arrancaba con el viejo sonando y en el iPad no hay
fundido): nunca suenan dos emisoras a la vez (sospecha: con cascos Bluetooth, eso tiraba rodillo y banda). En el ordenador,
igual (fundido). 2) Micro: `mensajeErrorMicro` (bloqueado con los pasos según aparato, `comoDesbloquearMicro`; ocupado por
otra app; sin micro; navegador sin micro). 3) `vigilarMicroBloqueado` (Permissions API, no en iOS): el botón dice «🔒 Micro
bloqueado» con los pasos antes de tocarlo. 4) Al cambiar de circuito el micro no se vuelve a pedir: `ReservaMicro`
(`reservaMicroRef` en App) guarda micro y AudioContext; `apagar(true)` los deja abiertos y se sueltan al salir de la voz o
del recorrido (`soltarReserva`). Probado en Chromium (ordenador y con agente de iPad): dos aparatos conectan, tras el cambio
reconectan con el mismo micro (2 peticiones, no 3), al salir se apaga, avisos correctos, radio sin solaparse en iPad.
Masaje del fisio: 60 RideCoins (broma del club; antes 90). Sin reglas nuevas.

30-11: filtro de picos imposibles (`entrenamiento/filtroPicos.ts`, en `useGrabacion` con `leerReferenciaPicos` = FTP y
`objetivoRef`). José (Suito, iPad): 1613 W sueltos en un rodaje a 129 W. Un salto > 2×FTP y > 2,5× la media de las 3
lecturas anteriores (y no cerca de lo que pide el ERG: ≤ 1,5× objetivo no se revisa) queda a la espera: si la siguiente
lectura sigue alta (> 1,8× esa media) es real; si vuelve a lo normal, se cambia por la lectura anterior (y se ajusta
`sumaPotencia`). Más de 4×FTP necesita 2 lecturas altas. Pendiente al terminar = fallo. Solo cambia lo grabado (máximos,
récords, Strava); en pantalla igual. Probado: Z2 con 10 s a 480 W (libre y ERG), sprints de 3 y 5 s, pico de 1 y 2 lecturas.
Radio de José: confirmado que era el iPad básico con cascos Bluetooth (sin cascos, perfecto).

30-11 (2): conexión a Firebase desde la sesión en la nube (MCP de Firebase, `firebase_login` con la cuenta de Google de
Jesús; red del entorno abierta a auth.firebase.tools, Google y la base de datos). Las reglas de la nube son idénticas a
`firebase/database.rules.json` (comprobado con `npx firebase-tools@14 database:get /.settings/rules --instance
ciclismo-amigos-default-rtdb`; `firebase_get_security_rules` da «Invalid URL» por la instancia europe-west1). La sesión
de Firebase es solo de esa conversación: en otra hay que volver a entrar. Datos de los amigos: solo si Jesús lo pide.

02-12: los «Rechazos» de las reglas en Uso (100 de 6,9 K) eran sobre todo `esAdmin` (admin.ts): para saber si era el
administrador, cada ciclista intentaba leer `fichas` y las reglas le decían que no (uno por apertura). Ahora compara con
`UID_ADMIN` y, si no, lee `admins/{uid}` (cada uno puede leer el suyo): sin rechazos. Quedan los de las limpiezas a la vez
(dos aparatos borran el mismo mensaje viejo del chat o la misma salida programada caducada: el segundo es «no»). Sin
reglas nuevas. Recordatorio el 09-12 para la captura de Uso de una semana entera.

02-12 (2): **🏋️ Su entreno** (idea de Jesús): tercera forma de unirse desde «Amigos rodando ahora» (además de «A su
lado» y «Siempre juntos»), solo si el amigo hace un entreno (`en` = nombre del entreno en su nodo de `ciclistas`). Quien
hace un entreno lo publica en `salas/{sala}/entrenos/{uid}` = { def (JSON del entreno), id, pos (segundo del entreno), corre,
int (intensidad %), t } (`publicarEntreno` en useSalida; `def` solo al cambiar de entreno; `pos` al pausar, saltar, cambiar
intensidad y cada 30 s; onDisconnect lo borra). Quien se une (`siguiendo` en App, `rodarJuntoA(…, 'entreno')`) aparece a su
lado, carga el entreno (`validar` de compartidos.ts) en el mismo punto (`posicionLider`) y cada segundo (`relojSeguir`) se
engancha a él si se separan > 2 s: si el amigo pausa o salta, se ajusta; si yo pauso, al seguir vuelvo a su punto. Cada uno a
su FTP con la intensidad del amigo; saltar bloques e intensidad, bloqueados mientras se sigue (aviso). Panel
«🏋️ Entreno de X · Soltarme». Si el amigo termina o se va, sigo solo. Lo hecho antes de unirme no cuenta en mis vueltas ni
bloques. Probado: reglas en el emulador (11 casos) y dos cuentas en el navegador (Beto entra en el minuto 10 de Ana; Ana salta
bloque y Beto la sigue). Reglas subidas por mí a Firebase el 02-12 (`firebase-tools deploy --only database`; copia de las
anteriores comprobada) y verificadas: iguales a las del proyecto. Confirmado por Jesús el 02-12: funciona.

03-12: **grupo con anfitrión** (sesión de Jesús con Dani: al cambiar de circuito Dani se quedaba, el entreno dejaba de
seguirse y el anfitrión saltaba de uno a otro). En App: 1) el anfitrión no cambia solo: si se va de la sala se le esperan
3 min (`ausenteRef`) antes de que otro coja el mando; botón «👑 Pasar el mando a X» (`pasarMando` → `salida.pasarMando`,
y quien lo pasa no lo reclama: `anfitrionHastaRef` = 0, `heredadoRef`). 2) Al cambiar de circuito (cruce o meta) el
anfitrión escribe en la sala que deja `quedada.va` = { c, s, t } (`anunciarCambioCircuito`) y llega «trayendo el grupo»
(`traigoGrupoRef`: coge el mando de la sala nueva con el mismo modo y suministros, sin esperar); los demás (no sueltos) lo
ven (`vaVistoRef`: lo que ya estaba al entrar no cuenta), van al mismo punto (`pasarACircuito`) y esperan 30 s sin coger el
mando (`esperoAnfitrionRef`). El anfitrión puede girar en los cruces aunque vaya pegado. 3) «Su entreno» no se abandona hasta
45 s sin datos del amigo (`nuloDesdeRef`): sobrevive al cambio de sala. 4) Intensidad: (19-12, a petición del usuario) cada uno
lleva la suya; quien se une empieza al 100 % y sus + / − no tocan a nadie (antes se cambiaba para todos con
`salas/{sala}/intensidad`; eso se quitó, la regla de Firebase sigue pero no se usa).
Bots del anfitrión (19-12): quien va con alguien (`siguiendo`, `juntosCon` o la quedada «juntos» de otro: `jefeBotsUid` en App)
ve los bots de él y no pone los suyos (se le quitan; el menú de bots lo explica) hasta soltarse o que el otro se vaya. Quien no va
con nadie publica los suyos cada 3 s en `salas/{sala}/bots/{uid}` = { def (JSON con nombre, cartel, carril y avatar; solo al
cambiar), pos (JSON [s, v] de cada uno), t } (`publicarBots`/`escucharBots`, `fichaBotsAnfitrion`/`botsDelAnfitrion`/
`moverBotsRemotos` en bots.ts); los demás los mueven a su velocidad corrigiendo hacia lo publicado. Las grupetas compartidas
(`grupetas`) siguen como estaban. Regla nueva `bots`. 5) «⏮ Bloque atrás» (`bloqueAtras`: al principio del tramo anterior; repetir una serie) y
«Saltar bloque»: solo quien marca el entreno (al que le sigue, aviso). 6) Las tres franjas del centro (quedada, «juntos», su
entreno) son ahora una etiqueta pequeña arriba a la derecha (`.chip-grupo`: «👑 Ana · 🏋️ entreno de Ana» y ⚙️ con Soltarme,
carrera libre, suministros y pasar el mando); el centro queda para el crono de subidas y metas volantes. En el móvil, abajo.
7) Grupetas en grupo: solo las compartidas de la sala (las propias salían repetidas) y solo el anfitrión las crea. 8) Strava:
título = nombre del entreno + « · rodillo» (lo usa TriCoach Entrenos para emparejar; rodando libre, «Rodaje virtual · N km»);
descripción «Entrenamiento realizado con app RideCrew» o «Beluquedada en RideCrew» si hubo compañeros (`resumen.companeros`). Fotos en Strava: la API pública no deja subirlas (Zwift y
MyWhoosh son socios de Strava). Reglas nuevas (`quedada.va`, `intensidad`), probadas en el emulador (11 casos). Probado con dos
cuentas en el navegador: unirse a su entreno, intensidad de Beto → Ana, bloque atrás, Beto no salta, Ana se va al Faro y Beto
la sigue con el entreno en el mismo minuto, Ana sigue de anfitriona allí y pasa el mando a Beto (se mantiene).

04-12: voz (sesión de Jesús con Pablo y Luis): se cortaba al girar en un cruce y al pasar por meta, tardaba 5-10 min en
volver, y con tres Pablo y Luis no se oían entre ellos (los dos oían a Jesús). Causas: 1) al cambiar de sala (o con un corte
de internet: estado `sin-conexion`) App colgaba todas las llamadas y volvía a llamar; 2) si una oferta o respuesta se perdía
(buzón vaciado al entrar, `remove(buzon)`) nadie volvía a llamar: solo se reintentaba con `failed`, nunca con una llamada a
medias ni con `disconnected`. Ahora (voz.ts): `cambiarCanal` (otra sala: las llamadas SIGUEN, solo cambian presencia y
buzón; `vozSalaRef` en App) y `reanunciar` (tras un corte); vigilante cada 4 s (`vigilar`): llama a quien está sin llamada,
y si una lleva sin conectar 12 s (el que llama) / 25 s (el otro) o 6 s en `disconnected`, se cuelga y se vuelve a llamar; a
quien no está en la lista de la voz se le cuelga a los 30 s (no al momento). Mensajes con número de intento (`{ n, d }` en
`datos`, `envolver`/`desenvolver`; sin reglas nuevas) para no mezclar respuestas de una llamada vieja. El buzón ya no se vacía
al entrar: solo se tiran los mensajes de > 5 min. Probado (`pruebas/voz-grupo.html`, salas en memoria y micros falsos): cambio
de circuito con 3 s de diferencia → misma llamada, conectada; oferta perdida → conecta sola (~15 s); tres a la vez todos con
todos; quien se va a otro circuito se cuelga a los ~30 s. Sin TURN: si dos aparatos están tras redes que no se dejan conectar
directamente (datos móviles, algunas fibras), ese par no se oirá nunca; haría falta TURN (Cloudflare Realtime TURN con
credenciales que dé el Worker; pendiente de que Jesús lo quiera).

08-12: Daniel de la Cruz (entrenador, TrainingPeaks) subía a mano el archivo de RideCrew y solo veía un bloque: la web solo
descargaba el .tcx, con una única vuelta (el FIT con una vuelta por intervalo solo iba a Strava). Ahora «Descargar .fit»
(principal) y «.tcx» en el resumen y en el historial (`descargarFit`/`compartirFit` en fit.ts; compartir manda el FIT).
`vueltasSesion(e)` (fit.ts) da las vueltas de `resumen.vueltas` con su tipo: < 60 % del FTP (`resumen.ftp`, o de la vuelta
más fuerte) = descanso, las flojas del principio = calentamiento y las del final = vuelta a la calma (`intensity` del lap en el
FIT; Active/Resting en el TCX, que ahora también lleva un Lap por bloque). Probado con el lector oficial de Garmin
(@garmin/fitsdk): archivo íntegro, 10 vueltas con su tipo. Las sesiones antiguas también salen con bloques (tienen `vueltas`).

13-12: **42 entrenos exprés** (idea de Jesús: exigirse con poco tiempo), 6 por categoría de 20′ a 45′ (uno cada 5′) en
Entrenamiento rápido, Test, Endurance, Sweet Spot, Tempo, Threshold y VO2Max (no en Recovery ni Tapering): `EXPRES_*` en
biblioteca.ts (ids `b-ex-{cat}-{min}`, salen al final de cada carpeta; helper `serie` para over-unders y critérium). Tests con
`estimaFtp` (rampa 1′ 0,75; 5′ 0,8; 8′ 0,9; 10′ 0,92; 12′ 0,91; 20′ 0,95). Comprobado: los 42 duran justo lo que dicen y todos
tienen calentamiento que se puede saltar. Biblioteca: 193 (los logros de biblioteca suben solos con `TOTAL_BIBLIOTECA`).

14-12: **ideas de intervals.icu** (Jesús). 1) Zonas al terminar y en el historial («📊 Zonas», `DetalleSesion`):
tiempo exacto en las 7 zonas de vatios de Coggan (% del FTP de esa sesión) y en 5 de pulso (% de la FC máx.: <60, 60-70,
70-80, 80-90, >90; solo con ≥ 60 s de pulso) — `entrenamiento/zonas.ts` + `ZonasEntreno.tsx` (clases `.zonas-tabla`; ojo,
`.tabla-zonas` es la de PanelFtp). Las sesiones guardan `resumen.tss` (NP 30 s, IF = NP/FTP) y `resumen.nombre` (entreno).
2) **Escribir un entreno como texto** (`entrenamientos/texto.ts`, `EditorTexto.tsx`; solo por tiempo): «- 10m 65%»,
«50-75%» rampa, «240w», «Z1-Z7», «libre»; «4x» repite hasta la línea en blanco (2 pasos fijos → `intervalos`, si no
`serie`); líneas sin duración = títulos. «✍️ Nuevo escribiendo (texto)» y «✍️ Texto» en cada tarjeta (`aTexto`; quita la
horquilla). Categoría automática o elegida; casilla para compartir. Ida y vuelta probada con los 193 del catálogo.
3) **📅 Calendario** (`PantallaCalendario.tsx`, botón en Inicio): mes con las sesiones (✅ duración · TSS), totales por
semana y mes, detalle del día (W, ppm, km, TSS, kcal, zonas). Programar entrenos en hoy o días futuros (buscador),
cambiarlos de día o quitarlos; los de TriCoach salen en su fecha. Plan en `calendario/plan.ts`: `rodillos.plan` y
`usuarios/{uid}/plan/{id}` = { id, dia, entreno (copia), t } (gana el `t` más nuevo; lo quitado va a `borrados/c_{id}`).
Hecho = sesión de ese día con el id en `entrenosCompletados` o el mismo `resumen.nombre`. En el inicio, «📅 Hoy te toca»
(`HoyTeToca`) con «▶ Empezar». TSS de sesiones antiguas: calculado una vez (`rodillos.tssCache`).
4) **Explicación la primera vez + ⓘ** en todas las pantallas (`ayuda/ayuda.ts` con los textos `AYUDAS`, `Ayuda.tsx` con
portal a body): inicio (tras el asistente), entrenamientos, ficha, crear, texto, calendario, historial, tienda, rankings,
resúmenes, circuitos, tu ciclista, ajustes, cuenta, admin y recorrido. Vistas en `rodillos.ayudaVista` y
`usuarios/{uid}/ayuda/{clave}` (número). Al añadir una pantalla, añadir su texto en `AYUDAS`.
Reglas nuevas (`plan`, `ayuda`) probadas en el emulador (10 casos) y **subidas por mí** el 14-12 (copia de las anteriores
comprobada; tras subir, iguales al archivo).

16-12: editor por bloques con **zonas** (Jesús): junto a cada potencia, `SelectorZona` (EditorEntrenamientos) con Z1-Z7
(`ZONAS_EDITOR`/`zonaEditorDe` en zonas.ts: % del FTP y vatios con el FTP de Ajustes); al elegir una se pone su centro
(50/65/83/98/113/135/160 %) y se afina a mano; si se escribe a mano, marca la zona en que cae. La lista de bloques es ahora
`EditorBloques` (exportado). **✏️ Modificar antes de empezar** (`ModificarEntreno.tsx`, estado `modificando` en App): en la
ficha del entreno, en el Calendario (hoy) y en «Hoy te toca»; edita una copia de los bloques solo para esa sesión (mismo id y
nombre: el calendario y TriCoach lo reconocen), «↺ Dejarlo como estaba» y casilla «Guardarlo también en mis entrenos»
(propio nuevo «… (mío)»). No está en el selector de entrenos del recorrido. Sin reglas nuevas.

22-12: **análisis de pulso arreglado** (Jesús: «no hay series iguales» con 2×20′, y con 2×10′ + 4×5′ solo miraba las 4×5′).
Antes exigía 3 series iguales y solo analizaba el grupo más numeroso. Ahora (`analisisFc.ts`): todos los grupos de 2 o más
series iguales (±4 % de vatios, ±15 % de duración), cada uno con su gráfica, cifras y veredicto (`grupos: GrupoFc[]`; el
general es el peor). Con 2 series no hay prueba t: se valora por la diferencia (< 1,5 % muy bien, < 3 % bien, < 6 % atención).
Series de 8′ o más: desacople dentro de cada serie (sin el primer cuarto). Piezas pegadas con vatios distintos (over-unders,
«Tempo alto con cambios 3×12′») se juntan en una serie compuesta si hay 2 o más iguales. La huella guarda también los otros
grupos (`resumen.fc.otras`) para compararlos la próxima vez. Probado con 7 sesiones reales de Jesús (16-12 a 22-12). Sin reglas nuevas.

29-12/30-12: Paco Lara (D100, «todos juntos» con Jesús de anfitrión): Strava 1 h con 36 min pedaleando. Sus datos: los
primeros 25 min **sin ningún vatio** (pulso sí, por eso las calorías bien); a las 19:26 llegaron de golpe y el ERG fue bien.
Sin vatios la física no avanza (distancia 0), pero pegado al anfitrión su ciclista se movía con el grupo y no se daba cuenta
(y al pausar Jesús, con los dos a 0 de `vp`, se quedó pegado a él, quieto). No fue la pausa ni las reglas. Ahora, rodando (o en
pausa automática) 30 s seguidos sin datos de potencia: aviso rojo `.aviso-sin-vatios` en el recorrido («⚠️ No llegan vatios del
rodillo», `sinVatios` en App → VistaRecorrido) y una línea en el Registro. La causa del corte (¿D100 conectado tarde o se le cayó
el Bluetooth?) no se puede saber: la web no guarda el registro de conexiones. Sin reglas nuevas.

30-12: **🪟 Ventana flotante** (Chrome/Edge en el ordenador; idea de Jesús tras ver el simulador de FitMCP de Planeta
Triatlón): botón en el recorrido (solo si existe `documentPictureInPicture`; no hay en Android ni iOS) que abre una ventanita
siempre encima (`components/VentanaFlotante.tsx`, portal de React con los estilos copiados) con vatios (color según el
objetivo), pulso, cadencia, bloque del entreno con barra y el siguiente, tiempo, km, velocidad, Pausa/Seguir y el aviso sin
vatios. **Relojes con la web tapada** (`src/reloj.ts`, `intervalo`/`quitarIntervalo`): con la pestaña o ventana tapada
(Netflix, otra web u otra app), Chrome frena los `setInterval` a 1/s y, a los 5 min, a 1/min. Medido el 30-12 con Chrome de
verdad (xvfb, pestaña tapada con `/json/activate`, gracia acortada con `--enable-features=IntensiveWakeUpThrottling:
grace_period_seconds/10`; Playwright no sirve: deja la página «visible»): 3 min tapada, 0,16 km antes y 1,68 km ahora (igual
que a la vista). `reloj.ts` usa un Web Worker que late cada 25 ms (sus relojes no se frenan) y reparte a cada reloj; sin
Worker, `setInterval`. Van por ahí todos los de App.tsx, useGrabacion, el vigilante del ANT+, el envío de mi nodo de la salida
(useSalida) y el vigilante de la voz: **los relojes nuevos de rodar, también**. Vale con o sin ventana flotante. En iPad y
móvil no se puede: iOS duerme Bluefy y Android congela la web al salir; una PWA no lo cambia. Sin reglas nuevas.

30-12 (2): Daniel de la Cruz perdió un entreno con Jesús: le dio a «Salir» y aceptó «¿Salir sin guardar?» (en la nube su
última sesión era del 22-12; lo de la sala no se guarda). Ahora «Salir» con algo grabado abre `.salir-recorrido` (App,
`preguntaSalir`): «💾 Guardar y salir» (= `terminar(null)`, historial y Strava), «Salir sin guardar» (`salirSinGuardar`: deja la
copia de `sesionEnCurso`, 12 h, y en el inicio sale «⏯️ Tienes un entrenamiento sin terminar» con Retomar) y «Seguir rodando».
Probado en el navegador los tres caminos. Sin reglas nuevas.

01-01: análisis de pulso con los **vatios de verdad** (Jesús: 2×20′ a 202 W, la 2.ª subiendo con «+» cada 5′, 220 W de media
y 245 W al final: salía «fatiga» por +9 ppm). Cada serie guarda `vatiosMedios`, `vatiosInicio`/`vatiosFin` (primer y último cuarto);
solo se comparan las hechas a los mismos vatios reales (±4 % entre ellas, `mismosVatios`) y sin subir o bajar a mitad (> 6 %,
`escalonada`; si el bloque ya sube y baja en el entreno, ondas o rampas, `formaDelEntreno`, eso no cuenta). Las demás salen «no se
compara» explicando cómo se hicieron (`comoFue`). Si no quedan 2 iguales (`sinComparar`, `comparable: false`): vatios y pulso de la
1.ª a la última y si el pulso subió más o menos que los vatios; sin deriva ni recta en la gráfica, y sin huella para la próxima vez.
La huella usa los vatios reales. Probado con 11 sesiones de Jesús: cambian 4 (todas porque subió la intensidad en algunas series).
Sin reglas nuevas.

01-01 (2): **mapa de Strava en La Mancha** (antes en el mar, todos los circuitos encima del mismo punto, y al cambiar de
circuito salía una raya de 0,7 a 7 km). Strava dice que las «Virtual Ride» no cuentan en las clasificaciones de carretera, así
que se puede ir a tierra. `prepararGeo` (tcx.ts): centro `LAT0`/`LON0` (39,278, −3,068: viñedos entre Alcázar de San Juan y
Tomelloso, sin pueblos; Arenales de San Gregorio queda al noreste) y cada circuito movido y girado (`SITIO_CIRCUITO`, calculado
para que los cruces casi coincidan: hueco máximo 1,8 km; **recalcular si se añade un circuito o un cruce**). Todo ocupa ~7 × 8 km.
Enlace al cambiar de circuito (cruce o meta): el primer tramo del circuito nuevo sale desplazado desde donde se dejó el anterior
y se coloca poco a poco (300 m a 3 km, `enlaces`), sin rayas rectas; también la altitud. Solo las sesiones nuevas; las muestras de
la nube no guardan `s`, así que las sesiones bajadas de la nube no llevan mapa. Sin reglas nuevas.

### Probado
- iPad con Bluefy: va fluido (confirmado por el usuario el 27-09).

### Próximos pasos
- **José (29-11, pendiente de sus respuestas):** 1) «cada ~30 s se pone dura»: sospecha principal, la 〰️ horquilla puesta
  sin saberlo (`rodillos.horquilla` se queda guardada en el aparato; sube y baja cada ~18 s). Descartado: sesión abierta de
  Jesús (no la había) y fallo general (Juanillo rodó bien). Preguntado: ¿sale «〰️ Horquilla ±N W»?, ¿qué entreno?, captura
  del Registro. Si se confirma, propuesta: que no se guarde entre sesiones y que se vea más. 2) Al cambiar de emisora se le
  caían rodillo (Suito) y banda en el iPad. A Jesús (iPad + Redmi Buds 4 Pro) nunca le pasó. Preguntado: modelo de iPad,
  ¿auriculares/altavoz Bluetooth o altavoz del iPad?, ¿la web volvía al inicio o solo sensores en blanco? Prueba: radio por
  el altavoz del iPad. Posible arreglo si hace falta: un solo reproductor en iOS (hoy hay dos y se solapan un instante).
- **Consumo de Firebase (02-12-2026):** captura de Uso del ciclo de facturación de diciembre (empezó el 01-12): **3,1 MB
  de descarga** en ~1-2 días (antes de los arreglos del 26-11: 203 MB en 7 días, ~29 MB/día) → ~90 % menos. 8,5 MB
  guardados (antes 6,44), 1/100 conexiones, carga 2 %, 6,9 K autorizaciones de reglas y **100 rechazos** (sin mirar aún qué
  lectura o escritura rechazan las reglas). Confirmar con una semana entera de datos (~09-12).
  **09-12 (ciclo del 01-12 al 09-12, ~8,5 días):** 45,73 MB de descarga (~5,4 MB/día, ~38 MB/semana: −80 % frente a
  los 203 MB/semana; al mes ~160 MB de los 10 GB gratis, 1,6 %), 3/100 conexiones como máximo, 10,25 MB guardados, carga 2 %,
  69 K autorizaciones, **762 rechazos** (1,1 %, el 02-12 era 1,4 %) y 0 errores. Los rechazos no cuestan ni rompen nada; ya no
  es `esAdmin`: quedan sin identificar (Uso no dice qué ruta; candidatos: limpiezas a la vez del chat/salidas programadas,
  borrado de señales de voz, reintentos de `escribirAvatar`/`mandarEntreno`).
- **Cómo repetir el análisis de Firebase** (Jesús quiere volver a hacerlo cuando crezca: Strava ya admite 999 deportistas).
  Captura de consola de Firebase → Realtime Database → Uso (`database/usage/current-billing`), periodo = ciclo de
  facturación (empieza el día 1 de cada mes): Conexiones (pico), Almacenamiento, Descargas (total del ciclo), Carga (máximo) y
  Métricas de las reglas (Autorizaciones, Rechazos, Errores). Límites del plan Spark: 100 conexiones a la vez, 1 GB guardado,
  10 GB/mes de descarga; si se pasa, la base de datos se corta hasta el mes siguiente (no cobra). Referencias:
  antes de los arreglos del 26-11, 203 MB/semana; 02-12, 3,1 MB en 1-2 días y 100 rechazos de 6,9 K; 09-12, 45,73 MB en
  ~8,5 días (~5,4 MB/día), 3 conexiones, 10,25 MB, carga 2 %, 762 rechazos de 69 K (1,1 %), 0 errores. Regla práctica:
  descarga por ciclista activo y día ≈ (MB del periodo / días) / ciclistas que rodaron; vigilar sobre todo las **conexiones**
  (cada aparato con la web abierta es una; con la web oculta 2 min se desconecta, `goOffline`) y la descarga al mes (alarma
  a partir de ~5 GB). Si hiciera falta más: plan Blaze (pago por uso, 1 $/GB de descarga) o repartir en varias bases de datos.
  Rechazos: Uso no dice qué ruta; para buscarlos, revisar las escrituras que pueden chocar (limpiezas del chat y de salidas
  programadas, señales de voz, `escribirAvatar`, `mandarEntreno`) o usar `firebase database:profile`.
- **Tele: APARCADO el 19-12** (Jesús, Sony Bravia; su navegador no tiene Web Bluetooth, sale el aviso). Hoy: usar la tele
  como pantalla (Chromecast «Enviar…» desde Chrome, AirPlay desde el iPad o HDMI del portátil). Idea aparcada: «modo
  tele» (el móvil/iPad conecta el rodillo, graba y hace de mando; la tele, con la misma cuenta, solo dibuja el 3D con los
  datos que le manda el móvil por Firebase cada segundo). Dudas: que el 3D vaya fluido en el procesador de la tele (antes,
  prueba con el modo demostración en la tele) y ~1 s de retraso. Aparcado por lío frente al número de usuarios actual.
- **TrainingPeaks: APARCADO el 09-12** (Jesús). Idea: botón «Conectar con TrainingPeaks» como el de Strava (OAuth, secreto en
  el Worker) para subir el .fit con bloques al calendario del deportista con un clic (su entrenador lo ve). Técnicamente igual
  que Strava (API de socios: subida asíncrona de archivos .FIT/.TCX/.PWX, permiso `file:write`; documentación en
  github.com/TrainingPeaks/PartnersAPI). Problema: solo dan acceso a aplicaciones comerciales aprobadas (formulario, respuesta
  en 7-10 días; no para uso personal; han retirado accesos a otras apps). Plan cuando se retome: pedirlo en nombre de TriCoach
  (le preparo el texto, lo envía él), y si aprueban, programarlo y probarlo con su cuenta o la de Daniel de la Cruz. Mientras,
  «Descargar .fit» (08-12) y subida a mano. Sin confirmar si el deportista necesita cuenta Premium para recibirlo por la API.
- **Elite Turbo Muin** (25-11, amigo nuevo): rodillo de fluido sin palanca ni control (el apaño de la palanca 1-8 es del
  Novo Force de Aitor, magnético: no sirve aquí). Hace falta un sensor: Misuro B+ (vatios con la curva de Elite; en
  ordenador/Android sale en «Potenciómetro»; en iPhone/iPad, con «Ver todos», sin probar) o, mejor y más barato, un sensor
  de velocidad Bluetooth normal. Propuesto añadir el preset «Elite Turbo Muin» en `potenciaVirtual.ts` (buscar su curva
  publicada o calibrar con un dato suyo). Jesús lo guardó para más adelante.
- **Paco Lara** (25-11, pendiente): Van Rysel D100 (vatios, sin cadencia) + Zwift Cog, sin pedales ni sensor de cadencia. En
  ERG no hay problema (la marcha no cuenta y la protección del ERG mira los vatios). En «Rodar libre» los cambios virtuales
  no hacen nada (`potenciaMarcha` necesita la cadencia) y con una sola marcha física las subidas se le harán muy duras.
  Soluciones propuestas: sensor de cadencia (20-30 €, lo recomendado) o calcular la cadencia con la velocidad del rodillo
  (con el Cog la relación es fija; calibrar una vez pedaleando a cadencia conocida). Jesús decide. Luis Sendra (KICKR CORE
  + Zwift Cog: el rodillo da cadencia) y Daniel de la Cruz (D100 + Assioma para la cadencia) no tienen problema.
- **Strava: plazas AMPLIADAS el 08-12-2026** (solicitud del 25-11 aprobada): 999 deportistas, 600 peticiones/15 min y
  6.000/día (lectura 300/15 min, 3.000/día). `PLAZAS_STRAVA` = 999 en el panel 🛡️. Cada subida gasta pocas peticiones
  (subir, consultar el procesado y ponerla como «Virtual Ride»): sobra para cientos de sesiones al día. No cambiar el dominio
  de callback `tricoach.es` (lo usan RideCrew y Entrenos).
- Ideas del usuario del 21-11 (el micro ya está hecho, 22-11). 2) **Música según vatios/pulso**: Amazon Music no tiene API para
  webs; Spotify sin «audio features» para apps nuevas y desde 2026 el modo desarrollo exige Premium y máx. 5 usuarios;
  viable: canciones propias subidas una vez a la web (IndexedDB, el BPM lo calcula RideCrew) o dos listas de YouTube
  (suave/caña) que cambian con el bloque. Hecho el 22-11 el **modo radio** (ver arriba); idea original: un **modo radio** con 3-4 emisoras «a lo GTA» para
  todos sin preparar nada: emisoras reales por internet (Radio Browser API, gratis y abierta; solo enlaces HTTPS; no
  renombrarlas como nuestras, se dice cuál suena) y «DJ automático» que cambia de emisora entre series y descansos.
  Pendiente de su visto bueno y de los estilos. 3) **intervals.icu**: API con OAuth (hay que pedir alta de app) o clave
  personal; subir sesiones (FIT) y leer entrenos planificados del calendario. Ojo: en TriCoach Entrenos se descartó
  intervals.icu para mandar entrenos al Garmin; aquí sería otra cosa (RideCrew ↔ intervals).
- Ideas de marketing de TriCoach que el usuario guardó para más adelante (21-11): 1) firma en Strava de los entrenos
  de TriCoach («Entreno de TriCoach · tricoach.es» en la descripción); 2) mini ficha al tocar la etiqueta «Entreno de
  TriCoach» (logo, qué ofrece, enlace o WhatsApp de contacto); 4) entreno destacado de la semana (Jesús elige uno y sale
  el primero en Compartidos con ⭐ «Recomendado por TriCoach»); 6) invitación al terminar: si quien completa un entreno
  de TriCoach no es deportista suyo (sin conexión con TriCoach Entrenos), el sello final añade «¿Quieres un plan hecho a
  tu medida? Escribe a TriCoach» con enlace a WhatsApp o formulario (falta que Jesús dé el contacto). Ir proponiéndole
  más; él decide ahora o más adelante.
- 17-11: Strava pasa a identificadores de 64 bits el 1-6-2027. Ya preparado (`jsonStrava` en `servidor-strava/worker.js`
  y en `worker/stravaJson.js` de TriCoach Entrenos: los de 16 cifras o más se leen como texto). Comprobar antes de junio
  de 2027 que el Worker `strava-rodillos` tiene esta versión (si no se publica solo con Workers Builds, desplegarlo).
- Pendientes propuestas al usuario el 04-11 (las dejó para más adelante): pitidos 3-2-1 en los cambios de bloque
  de los entrenos (con opción de quitarlos); retos de la semana con RideCoins (3 sesiones, 100 km, salida con un
  amigo); que el entreno del día puesto en TriCoach Entrenos salga solo en RideCrew y se marque hecho allí (unir
  las webs con el Worker; comprobar antes que no añade pasos al deportista); carreras de grupo sobre las salidas
  programadas (salida a la vez, meta a X km, clasificación en el chat; necesita reglas nuevas).
- Aparcado el 09-11 (el usuario lo pidió dejar en memoria): avisar con una notificación cuando un amigo empiece a
  rodar. Telegram descartado (no se puede obligar a instalarlo). Plan acordado: Web Push. Android (Chrome): permitir y
  listo. iPhone/iPad: solo instalando la web en la pantalla de inicio desde Safari (iOS 16.4+; Bluefy no admite push),
  se sigue rodando en Bluefy. Envío desde el Worker de Strava: suscripciones en Cloudflare KV (sin tocar reglas de
  Firebase), clave VAPID privada como secreto del Worker (generada desde el panel 🛡️), aviso al entrar al recorrido
  (ID token), máximo uno por amigo cada ~2 h, casilla en Ajustes. Pasos del usuario en el PC: crear el KV y pegar el
  secreto. Antes, comprobar con el usuario que «Amigos rodando ahora» funciona (prueba los dos a la vez).
- Probar en el iPad el paso 4 (memoria y fps con los modelos escaneados).
- Posible cambio de nombre de la web (el usuario tiene opciones; ver niveles: solo nombre visible,
  renombrar el repositorio o dominio propio).
- Cuentas de usuario e historial en Firebase.
- Integración con Strava a través del NAS del amigo.
- Compartir entre amigos los entrenamientos creados.

## Gráficos nuevos (`src/mundo3d`, 02-12)

Opción en Ajustes → Gráficos del recorrido → Tipo: **Clásicos (por defecto)** / Nuevos (en pruebas); también
`?grafico=nuevo|clasico` (se guarda en `rodillos.graficos`, `recorrido/graficos.ts`). Viene del «Taller 3D»
(`../RideCrew-Taller 3D`, donde se hacen y miden los cambios gráficos; aquí solo llega lo optimizado).
- `mundo3d/escena.ts` `EscenaNueva`: mismas órdenes que `EscenaRecorrido` (tipo `Escena3D` en VistaRecorrido, que
  la carga con `import()`; si falla, `onFallo` y se vuelve a los clásicos). Si se añade una orden a la escena
  clásica, hay que añadirla también aquí.
- Usa `recorrido/circuitos`, `trazado`, `perfil`, `paradas` y `cielos` de la web (no copias). Recursos en
  `public/mundo3d/` (~14 MB); ciclistas y transcodificador basis compartidos con la clásica.
- Vestuario 3D (`mundo3d/vestuarioWeb.ts`) desde «Tu ciclista» solo con gráficos nuevos; compras con la tienda de
  RideCoins (`TiendaVestuario`). Avatar: `especie` ('beluga'), `equipacion` (dibujada) y `cascoNuevo` ('aeroRuta')
  opcionales; se mandan a la sala (reglas de Firebase subidas el 03-12; si se rechazan, `escribirAvatar` reintenta sin
  ellos). Los clásicos no dibujan la beluga (sale persona).
- 03-12: **equipaciones de pago** (`recorrido/equipacionesTienda.ts`, 100-400 RideCoins; en la despensa como
  «equipacion:id» dentro de `material`). Se compran en la Tienda, en «Tu ciclista» (clásico) o en el vestuario (nuevo).
  `ponerEquipacion` pone el dibujo y sus colores (maillot/franja/culotte) para que en los clásicos se vea parecida; elegir
  una equipación o color clásico la quita. **Norma del usuario:** todo cambio de una versión (clásica o nueva) se aplica
  también a la otra; antes de subir algo de los gráficos nuevos, traer y revisar lo último de `main`.
- Calidad automática por equipo (`rendimiento.ts`, `nota4`), resolución adaptable, 30/60 fps, vía ligera en gráficas
  flojas (`barato.ts`). Sin probar aún con cuenta real, iPad ni Android.

## Backend decidido

- **Firebase** en la nube para los usuarios, el historial y la salida en grupo. No proponer Supabase.
- **NAS del amigo** (UGREEN DXP8800 Plus con Unraid y Docker, 14 GB de RAM, siempre encendido y
  con HTTPS) para el servidor de Strava y la lógica multijugador que necesite backend propio.
