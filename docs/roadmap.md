# Roadmap de Solfa

| Campo | Valor |
|---|---|
| Documento | Roadmap del MVP por vertical slices (documento final) |
| Estado | APROBADO (2026-11-26) · rev. 1 APROBADA (2026-12-02) · rev. 2 APROBADA (2026-12-03) |
| Rama | `docs/spec-roadmap` (se crea al subirlo) |
| Depende de | `docs/specs/roadmap.md` (dudas R1–R7 resueltas) y los documentos aprobados de producto, stack, lógica, datos e interfaz |
| Fecha | 2026-11-26 |

## 1. Cómo se usa

- **MVP = V1 a V5** (R1): una guitarra completa en grado 1. Lo demás está en §4 como fases posteriores, sin orden fijo.
- *(rev. 1)* **El piano se adelanta** (spec `docs/specs/piano.md`, PN1): el slice **P1 · Piano por micrófono** va justo después de V1 y forma parte del MVP. *(rev. 2, R9)* Al cerrar V1 decides **acabar antes la guitarra**: P1 pasa detrás de V5 y sigue en el MVP.
- **Orden** (R2, *rev. 2*): V1 → V2 → V3 → V4 → V5 → **P1**. Los slices conservan su nombre.
- **Cada slice empieza en la puerta 2:** prompt de feature C.O.D.I.G.O, después el troceado (ya escrito para V1; los demás se trocean al empezarlos, con su aprobación), después un prompt por troceo y la implementación con sus revisiones.
- **Ramas y PR** (R7): una rama `feat/V<n>-<slug>` desde `origin/main` y una PR por slice, con **un commit por troceo**. La PR se fusiona cuando el slice entero se puede probar.
- **Contenido** (R6): Claude redacta cada lección en borrador y el usuario la revisa y aprueba antes de cerrar el slice.
- **Idiomas** (R4): la interfaz, en español, catalán e inglés desde V1; las lecciones, primero en español y traducidas al cerrar cada una.
- **Estados:** `pendiente | en curso | hecho | bloqueado`. Un troceo pasa a `hecho` solo con los tests en verde y las revisiones sin bloqueantes.
- **Cada slice cierra con su prueba** en el Android del usuario y en el PC (y en iOS cuando el slice lo pida): qué abrir, qué hacer y qué debería verse.

## 2. Slices del MVP

| # | Slice | Rama | Depende de | Estado |
|---|---|---|---|---|
| V1 | Guitarra, notas sueltas | `feat/V1-guitarra-notas` | — | hecho (PR badiacad/solfa#7, fusionada el 2026-12-03) |
| V2 | Grado 1 de guitarra completo | `feat/V2-grado1-guitarra` | V1 | hecho (PR badiacad/solfa#8, fusionada el 2026-12-03) |
| V3 | Progreso en la nube | `feat/V3-progreso-nube` | V1 | hecho (PR badiacad/solfa#9, fusionada el 2026-12-04) |
| V4 | Partitura, tablatura y repertorio | `feat/V4-partitura-repertorio` | V2 | hecho (PR badiacad/solfa#10, fusionada el 2026-12-06; arreglo V4.11 en badiacad/solfa#11) |
| V5 | Herramientas y estadísticas | `feat/V5-herramientas` | V2 | pendiente |
| P1 *(rev. 1, rev. 2)* | Piano por micrófono | `feat/P1-piano` (desde `main`) | V1 (va tras V5, R9) | pendiente |

### V1 · Guitarra, notas sueltas

- **Objetivo:** la app instalada en el móvil desde Cloudflare, de punta a punta: primer uso, calibración, afinador, inicio, temario mínimo, las 3 primeras lecciones del grado 1 (R3) en práctica y actuación, y su resultado.
- **Alcance:**
  - base técnica completa: Vite, React y TypeScript, sistema de diseño con los tokens, idiomas, Dexie, tests, CI, PWA y publicación en Cloudflare Pages con Access;
  - audio: tono (`pitchy`) y ataques (aubio) en un AudioWorklet, con calibración del retardo;
  - evaluación, puntuación y estrellas (R-NOTA, R-RITMO, R-CAL, R-PRAC, R-PUNT, R-EST) y desbloqueo lineal (R-PROG);
  - pantallas P1–P8 y P14 en mínimo, copiadas de sus maquetas (`docs/ui.md` §6);
  - prueba técnica del inicio de sesión con Google en la PWA, sin sincronizar (R5).
- **No alcance:** el resto del grado 1, prueba de nivel, racha y objetivo diario con datos reales (V2); sincronización (V3); partitura, tablatura y acompañamiento (V4); metrónomo y estadísticas (V5); acordes.
- **Prueba:**
  1. Abrir la URL de Cloudflare en el Android, entrar por Access e instalar la app.
  2. Hacer el primer uso: idioma, guitarra, itinerario y 15 minutos.
  3. Afinar la guitarra con el afinador.
  4. Abrir la lección 1, calibrar cuando lo pida y tocar el ejercicio 1 en práctica: la pista espera a cada nota y dice qué ha sonado.
  5. Repetirlo en actuación: al acabar se ven la puntuación, las estrellas y el desglose.
  6. Al llegar al objetivo, la lección 2 se desbloquea.
  7. Activar el modo avión y abrir la app: funciona igual.
  8. Cambiar el idioma a catalán y a inglés: ningún texto se rompe.
  9. En el PC, repetir los pasos 1, 4 y 5 con el menú lateral y los atajos.
  10. En el iPhone, instalar la PWA y entrar y salir con Google.

### P1 · Piano por micrófono *(rev. 1)*

- **Objetivo:** elegir piano y tocar sus primeras lecciones del grado 1 en práctica y actuación, viendo las notas sobre un teclado, con la misma experiencia de punta a punta que V1.
- **Alcance** (spec `docs/specs/piano.md`):
  - piano elegible en el primer uso y en Ajustes (hoy sale apagado);
  - entrada por **micrófono**, reutilizando la escucha de V1 (PN2); vale también en el iPhone;
  - lecciones de **mano derecha y de mano izquierda por separado**, notas sueltas (PN3), redactadas por Claude y aprobadas por el usuario (R6), en es, ca y en;
  - vista de juego con **notas que bajan hacia un teclado**, color por mano, con maqueta aprobada antes de programarla (PN4);
  - la calibración de V1 sirve; con piano no hay afinador (PN5).
- **No alcance:** MIDI (slice posterior), las dos manos a la vez, acordes, grados 2–8 de piano, partitura.
- **Antes de la rama** (PN6): mientras V1 se cierra, se pueden hacer la maqueta de la vista y el contenido de las lecciones.
- **Prueba:** en el Android y en el iPhone, elegir piano en Ajustes, abrir la lección 1 de mano derecha, tocarla en práctica y en actuación con un piano real (o uno digital por el altavoz), y repetir con una lección de mano izquierda.

### V2 · Grado 1 de guitarra completo

- **Objetivo:** todo el grado 1 de guitarra del itinerario de exámenes graduados, usable para aprender a diario.
- **Alcance:** el resto de lecciones del grado 1 con sus ejercicios; prueba de nivel (R-PROG); objetivo diario y racha con datos reales (R-STAT); punto débil en el inicio; traducción de las lecciones de V1 y V2.
- **No alcance:** el itinerario de conservatorio, la nube, la partitura y las estadísticas completas.
- **Prueba:** recorrer el temario del grado 1 de principio a fin en el móvil, hacer la prueba de nivel para saltar una lección y comprobar que la racha sube al cumplir el objetivo dos días seguidos.

### V3 · Progreso en la nube

- **Objetivo:** el mismo progreso en el móvil y en el PC.
- **Alcance:** sesión con Google; sincronización con Firestore (M5–M7) y sus reglas de seguridad; fusión por reglas (M6); exportar e importar en JSON (M8); estado de la sincronización en Ajustes.
- **No alcance:** las importadas (V10).
- **Prueba:** superar una lección en el móvil sin conexión, recuperar la conexión y ver la lección superada en el PC; exportar el progreso, borrar los datos de la app e importarlo.

### V4 · Partitura, tablatura y repertorio

- **Objetivo:** leer y tocar obras reales del grado 1.
- **Alcance:** vista de partitura y tablatura con alphaTab (P9), con el estilo del sistema de diseño; acompañamiento con volumen y silencio de la parte propia; Repertorio (P10) con las primeras obras de grado 1 de dominio público o licencia libre y su registro de licencias (P6); tira de partitura de la vista de juego en PC.
- **No alcance:** el importador (V10).
- **Prueba:** abrir una obra del repertorio, ver su partitura y tablatura, tocarla con acompañamiento en práctica y en actuación, y consultar su licencia.

### V5 · Herramientas y estadísticas

- **Objetivo:** cerrar el MVP con las herramientas de estudio.
- **Alcance:** metrónomo (P12); estadísticas (P13): tiempo, racha, evolución de puntuaciones y puntos débiles (R-STAT); puntos débiles convertidos en ejercicios; limpieza del detalle de más de 90 días (M9).
- **No alcance:** estadísticas de otros instrumentos.
- **Prueba:** usar el metrónomo con varios compases y acentos; tras unos días de práctica, ver el tiempo y los puntos débiles en Progreso y abrir un ejercicio generado desde uno de ellos.

## 3. Troceado de V1

Cada troceo tiene un objetivo y toca 1–3 ficheros o 1–2 comandos. Rama de todos: `feat/V1-guitarra-notas`, un commit por troceo.

**En paralelo** (cuando se cumplen sus dependencias): V1.4, V1.6, V1.7, V1.8, V1.10 y V1.11 tras V1.1; V1.13 desde el principio; V1.17 a la vez que el audio (V1.14–V1.16); V1.20 a la vez que la evaluación.

| ID | Tarea | Depende de | Estado | Verificación |
|---|---|---|---|---|
| **Base técnica** |  |  |  |  |
| V1.1 | Crear el proyecto con Vite, React y TypeScript 7 y comprobar que las herramientas lo aceptan (tech-stack §8) | — | hecho | `npm run typecheck` y `npm run build` sin errores |
| V1.2 | Vitest configurado, con `.npmrc` (`save-exact`) y un test de humo de la app | V1.1 | hecho | `npm test` en verde |
| V1.2b | Playwright configurado (Chromium, WebKit y Firefox), con un test de humo e2e | V1.2 | hecho | `npm run test:e2e` en verde |
| V1.3 | `ci.yml`: typecheck, tests, build y e2e en cada PR | V1.2b | hecho | La PR del slice muestra el CI en verde |
| V1.4 | Tailwind con los tokens de `design/tokens.json`, temas claro y oscuro y fuentes incluidas | V1.1 | hecho | Test que comprueba las variables de los dos temas; `npm run build` |
| V1.5 | Componentes base adaptados de shadcn/ui (`docs/ui.md` §3.4) | V1.4 | hecho | Tests de los componentes; vista de prueba en claro y oscuro |
| V1.6 | i18next con `locales/` (es, ca y en) y detección del idioma | V1.1 | hecho | Test que falla si falta una clave en algún idioma |
| V1.7 | Esquema de Dexie del primer slice: ajustes, calibración, progreso e intentos (`docs/domain-model.md`) | V1.1 | hecho | Tests de lectura y escritura con IndexedDB simulado |
| V1.8 | PWA con `vite-plugin-pwa`: manifiesto, iconos, caché y aviso de actualización | V1.1 | hecho | `npm run preview` y test e2e sin conexión |
| V1.9 | `deploy.yml` a Cloudflare Pages; el usuario crea los secretos y configura Access | V1.3, V1.8 | hecho (2026-12-03: publicado sin Access, P5.1; PWA instalada y sin conexión en el Android en V1.29) | La URL abre tras Access e instala la PWA en el Android; sin conexión sigue funcionando |
| V1.10 | Servidor de desarrollo con HTTPS en la wifi de casa, para el micrófono del móvil (tech-stack §7; se pregunta cómo) | V1.1 | hecho | El móvil abre la app de desarrollo y pide el micrófono |
| **Contenido** |  |  |  |  |
| V1.11 | Formato propio de lista de notas (M3) e IDs estables (M1), con su test | V1.1 | hecho | Test de formato y de IDs únicos |
| V1.12 | Lecciones 1–3 del grado 1 de guitarra en español, redactadas por Claude y aprobadas por el usuario (R6); traducidas al catalán y al inglés (R4) | V1.11 | hecho | Aprobación del usuario; test que valida el paquete `gtr.g1` |
| **Audio** |  |  |  |  |
| V1.13 | Generador de sonidos de guitarra para los tests de audio (S11.1: sustituye a las grabaciones del usuario) | — | hecho | Tests del generador: frecuencia y ataques donde se piden |
| V1.14 | Módulo `audio/pitch` con `pitchy` (el AudioWorklet llega con V1.22) | V1.1, V1.13 | hecho | Tests con sonidos generados (S11.1): cada nota da su altura |
| V1.15 | Comprobar el origen y la licencia de `aubiojs`, y módulo `audio/onset` (si no está claro, se para y se pregunta) | V1.14 | hecho | Tests: ataques detectados dentro del margen en las grabaciones |
| V1.16 | Calibración del retardo (R-CAL), por dispositivo y equipo de audio | V1.7, V1.15 | hecho | Tests de la lógica con clics simulados |
| **Evaluación** |  |  |  |  |
| V1.17 | Evaluación de cada nota: tono, octava y ritmo (R-NOTA, R-RITMO) | V1.11 | hecho | Tests de cada resultado y de los bordes de las ventanas |
| V1.18 | Modo práctica y resumen (R-PRAC) | V1.17 | hecho | Tests: espera, tempo sugerido y compases más fallados |
| V1.19 | Puntuación, estrellas y desbloqueo (R-PUNT, R-EST, R-PROG) | V1.17 | hecho | Tests con casos calculados según `business-logic.md` (p. ej. notas 88 y ritmo 76 → 83, ★★) |
| **Pantallas** (copiadas de `design/mockups/primer-slice/`) |  |  |  |  |
| V1.20 | Navegación: barra inferior en el móvil y menú lateral en el PC | V1.5, V1.6 | hecho | Test e2e de navegación en los dos tamaños |
| V1.21 | P1 · Primer uso en 4 pasos | V1.20, V1.7 | hecho | Test e2e del primer uso; revisión visual con la maqueta |
| V1.22a | Captura del micrófono: AudioWorklet que junta el audio en bloques y lo pasa a la app (`src/audio/captura/`) | V1.14, V1.15 | hecho | Tests del acumulador y del procesador; la captura real se prueba con el e2e del afinador (V1.22c) |
| V1.22b | Lógica del afinador (cuerda, cents y estado) y seguidor de tono en directo sobre los bloques de la captura | V1.22a | hecho | Tests con sonidos generados y bordes de los estados |
| V1.22c | P3 · Afinador: pantalla con el micrófono real | V1.22b, V1.20 | hecho | Test e2e en Chromium con micrófono simulado; revisión visual |
| V1.22d | Tiempos del audio: cada bloque llega con su instante en el reloj del AudioContext, y la captura toca los clics del metrónomo en ese mismo reloj | V1.22c | hecho | Tests del acumulador con tiempos y de la captura con el metrónomo simulado |
| V1.22e | Sesión de calibración: clics, ataques detectados con aubio y resultado (R-CAL-3); identificador del dispositivo y del equipo de audio (R-CAL-2) | V1.22d, V1.16 | hecho | Tests con palmadas generadas y el reloj simulado |
| V1.22f | P2 · Prueba de sonido (cuerdas al aire) y calibración tras el primer uso (S11.1) y desde ajustes | V1.22e | hecho | Test e2e en Chromium con micrófono simulado; revisión visual |
| V1.23 | P4 · Inicio, P5 · Temario y P6 · Lección | V1.12, V1.19, V1.20 | hecho | Test e2e: lección bloqueada y abierta; revisión visual |
| V1.24a | Escucha (una nota oída = un ataque y una altura estable tras él) y motor del modo práctica: la pista avanza al tempo elegido y se para en cada nota hasta que suena la correcta, guardando los fallos (R-PRAC-1, R-PRAC-3) | V1.17, V1.18, V1.22f | hecho | Tests con notas y ataques simulados |
| V1.24b | Pista de la vista de juego con PixiJS: cuerdas, notas con su traste, compases y línea de toque (ui.md §4) | V1.24a | hecho | Tests de la disposición; `npm run build` |
| V1.24c | P7 · Vista de juego en práctica: tarjeta "Te espero", qué ha sonado, tempo − / +, salir y girar el móvil | V1.24b | hecho | Test e2e en Chromium con micrófono simulado tocando el ejercicio; revisión visual; 60 fps en el Android (V1.29) |
| V1.25a | Motor del modo actuación: la pista no se para; cada nota oída se asigna a la esperada más cercana dentro de la tolerancia, descontando el retardo calibrado; las que pasan sin sonar, "no tocada"; puntuación al acabar (R-RITMO, R-PUNT, R-CAL-4) | V1.24a, V1.19 | hecho | Tests con notas oídas simuladas y retardo |
| V1.25b | P7 · Vista de juego en actuación: elegir el modo, resultado de cada nota con color e icono (ui.md §4.1), progreso por compases y leyenda, aviso sin calibración | V1.25a, V1.24c | hecho | Test e2e en Chromium con micrófono simulado; revisión visual |
| V1.26a | Guardado del intento (M4): intento y detalle; en actuación, mejor puntuación y estrellas del ejercicio y lección superada (R-PROG-1, R-PROG-2) | V1.25b | hecho | Tests unitarios con fake-indexeddb |
| V1.26b | P8 · Resultado de la actuación (maqueta `Resultado`): estrellas, puntuación, desglose con pesos, recuento por resultado, objetivo y siguiente ejercicio; guarda el intento | V1.26a | hecho | Test e2e: el intento queda guardado y desbloquea la lección |
| V1.26c | P8 · Resumen de práctica (maqueta `Resumen-Practica`, R-PRAC-4): tiempo, tempo sugerido, compases más fallados y error que más se repite; guarda el intento | V1.26a | hecho | Test e2e con micrófono simulado |
| V1.L1 | Limpieza: utilidades compartidas (`PORCENTAJE`, `enRango`/`enteroEnRango` en `src/comun/numeros.ts`; `ESTRELLAS_MAXIMAS` y `PUNTUACION_MAXIMA` exportadas; `useNombresNotas`; `sentidoTempo` en `practica.ts`), sin cambiar el comportamiento | V1.26c | hecho | Unitarios y e2e de los tres navegadores en verde |
| V1.L2 | Limpieza del juego: arranque común del micrófono y el oyente para práctica y actuación, pantalla de Empezar común, compases y ppm, notas del motor sin copiar en cada fotograma | V1.L1 | hecho | Unitarios y e2e de los tres navegadores en verde |
| V1.L3 | Limpieza del afinador y la calibración: pasar a `useCaptura` como el juego | V1.L1 | hecho | Unitarios y e2e de los tres navegadores en verde |
| V1.L4 | Limpieza de la CI: acciones de `ci.yml` fijadas por SHA y Dependabot para `github-actions` | V1.9 | hecho | YAML válido; la CI de la PR pasa |
| V1.L5 | CSP en modo `Report-Only` en `public/_headers` (PixiJS, Firebase, micrófono) | V1.9 | hecho (falta ver el informe en la vista previa) | La vista previa carga sin avisos de CSP en la consola, o se anotan |
| V1.L6 | Tests de pantallas y hooks con `@testing-library/react`: `Resultado`, `useActuacion`, `usePractica` y `useSesion` | V1.L2 | hecho | Unitarios nuevos en verde |
| V1.L7 | Retoques: textos `afinador.*` del juego a `comun`, medidas de `Juego.tsx` con token, selector común en Ajustes, umbral de silencio en un módulo neutro | V1.L1 | hecho | Unitarios y e2e en verde |
| V1.L8 | Aviso de licencia en Ajustes: Solfa es GPL-3.0-or-later, enlace al código (`badiacad/solfa`) y crédito de aubio (S5.2, S12.2) | V1.30 | hecho | Unitarios (744) y e2e de Ajustes (21, tres navegadores) en verde |
| V1.27 | P14 · Ajustes en mínimo: itinerario, objetivo, idioma, tema y calibración | V1.21, V1.22 | hecho | Test e2e de cada ajuste |
| **Cierre** |  |  |  |  |
| V1.28 | Prueba técnica del inicio de sesión con Google (R5); el usuario crea el proyecto de Firebase y su `.env` | V1.9 | hecho (2026-12-03, en V1.29) | Entrar y salir en la PWA del iPhone, el Android y el PC |
| V1.28a | Sesión con Google sobre Firebase Auth (`src/sync/`): configuración de `VITE_FIREBASE_*`, SDK diferido, ventana o redirección; `.env.example` | V1.27 | hecho | Tests de `src/sync` con Firebase simulado |
| V1.28b | Sección Cuenta en Ajustes (`useSesion`, `Cuenta.tsx`), textos es/ca/en; los e2e ignoran el `.env` | V1.28a | hecho | e2e: sin configurar, sin peticiones a Google |
| V1.28c | Prueba del usuario: crear el proyecto de Firebase y el `.env`; entrar y salir en el PC; con la web publicada (V1.9), en el iPhone y el Android | V1.28b, V1.9 | hecho (PC el 2026-11-30; Android e iPhone el 2026-12-03, en V1.29) | Entrar, recargar (sigue dentro) y salir en los tres |
| V1.31 | Fix: una pulsación fuerte no cuenta varias veces la misma nota; repetirla exige subida de volumen (6 dB, valor inicial) mientras la anterior suena | V1.22 | hecho (falta tu prueba en el Android) | Tests de la escucha; e2e; tu prueba en el Android |
| V1.30 | P14 · Ajustes: filas «Instrumento» e «Itinerario» que se pueden cambiar, con las opciones del primer uso; los no disponibles como «Llega más adelante» (U11) | V1.27 | hecho | Test de Ajustes y e2e: se ve la guitarra elegida, los demás apagados, y el cambio se guarda al momento |
| V1.29 | Prueba del slice en los dispositivos (§2, V1) y ajuste de los valores iniciales de `business-logic.md` si hace falta | Todos | hecho (2026-12-03) | Las 10 comprobaciones de la prueba de V1, hechas por el usuario: móvil, PC e iPhone, todo bien |

Lo que necesita al usuario: los secretos de Cloudflare y la configuración de Access (V1.9), el proyecto de Firebase (V1.28) y la prueba final (V1.29).

### Troceado de V2

Rama de todos: `feat/V2-grado1-guitarra`, un commit por troceo. Temario propuesto en `docs/specs/temario-guitarra-g1.md` (R6: lo apruebas antes de cerrar V2). La prueba de nivel es del grado entero (V2-D1, R-PROG-3).

**En paralelo** (cuando se cumplen sus dependencias): el contenido (V2.1–V2.4) y las estadísticas (V2.5–V2.8) no se tocan entre sí.

| ID | Tarea | Depende de | Estado | Verificación |
|---|---|---|---|---|
| V2.1 | Contenido: lecciones 4–6 (2.ª y 3.ª cuerdas, redonda) en `content/gtr/g1/` con textos en es, ca y en | V1 | hecho | 753 unitarios y 118 e2e (tres navegadores) en verde |
| V2.2 | Contenido: lecciones 7–9 (tres cuerdas agudas, 3/4 y blanca con puntillo, 4.ª cuerda); arreglos de la revisión de V2.1 (texto de e14/e15, `repetir(1)`, tests por lección y de figuras) | V2.1 | hecho | 774 unitarios y 118 e2e (tres navegadores) en verde |
| V2.3 | Contenido: lecciones 10–12 (5.ª y 6.ª cuerdas, escala de Do mayor); arreglos de los tests del catálogo de la revisión de V2.2 | V2.2 | hecho | 795 unitarios y 118 e2e (tres navegadores) en verde |
| ~~V2.4~~ | ~~Traducción a catalán e inglés de las lecciones 4–12~~: va dentro de V2.1–V2.3, porque el test de textos exige los tres idiomas a la vez (R4) | — | hecho dentro de V2.1–V2.3 | — |
| V2.5 | Tablas `pruebasNivel`, `estadisticasDia` y `puntosDebiles` (esquema Dexie v2) | V1 | hecho | 801 unitarios (con la migración de v1 a v2) y 118 e2e en verde |
| V2.6 | Tiempo de práctica (R-STAT-1): sumar minutos solo con un ejercicio en marcha | V2.5 | hecho | 815 unitarios y 118 e2e en verde |
| V2.7 | Objetivo de hoy y racha en Inicio con datos reales (R-STAT-2, medianoche del dispositivo) | V2.6 | hecho | 841 unitarios y 121 e2e en verde; tres rondas de corrección |
| V2.8 | Punto débil (R-STAT-3) calculado de los intentos (V2.8a) y mostrado en Inicio («Para practicar», V2.8b) | V2.5 | hecho | 869 unitarios y 121 e2e en verde |
| V2.9 | Prueba de nivel del grado 1 (R-PROG-3): la prueba `gtr.g1.prueba` en el paquete, enlace en el Temario, sus ejercicios en actuación y superar todas las lecciones (V2.9a datos y regla; V2.9b pantalla y juego en modo prueba) | V2.3, V2.5 | hecho | 892 unitarios y 127 e2e en verde |
| V2.10 | Prueba del slice en el móvil (§2, V2) y aprobación del temario (R6) | Todos | hecho | Prueba en el móvil OK y temario APROBADO (2026-12-03) |

### Troceado de V3

**APROBADO el 2026-12-03.** Rama de todos: `feat/V3-progreso-nube`, un commit por troceo. Decisiones: Firestore solo para tu `uid` (V3-D1), al entrar se fusiona y al salir se conserva lo local (V3-D2), exportar e importar en Ajustes · «Tus datos» (V3-D3). `security-auditor` con `opus` en V3.1, V3.4, V3.6 y V3.11.

**En paralelo** (cuando se cumplen sus dependencias): V3.1, V3.2, V3.3 y V3.4 no se tocan entre sí; V3.9 y V3.10 tampoco. V3.12 es tuyo y puede hacerse en cualquier momento antes de V3.13.

| ID | Tarea | Depende de | Estado | Verificación |
|---|---|---|---|---|
| V3.1 | Reglas de Firestore (`firestore.rules`, `firebase.json`) que solo dejan leer y escribir `usuarios/{tu uid}`, con un marcador en lugar del `uid`; tests de reglas contra el emulador (`firebase-tools`, `@firebase/rules-unit-testing`) y su script de npm | V2 | hecho | 24 tests de reglas contra el emulador; dos rondas de corrección (comodín de subcolecciones, cobertura) |
| V3.2 | Esquema Dexie v3 con la tabla `sincronizacion` (última sincronización, estado y cambios pendientes), con migración sin perder datos | V2 | hecho | 1136 unitarios con la migración de v2 a v3 |
| V3.3 | Fusiones puras de M6 (`src/sync/fusion.ts`): superado, mejores estrellas y puntuación, minutos por dispositivo, puntos débiles por dispositivo, ajustes clave a clave | V2 | hecho | 46 tests (propiedades con semilla fija); tres rondas (puntos débiles por dispositivo, V3-D6) |
| V3.4 | Validación de datos remotos e importados (`src/sync/validar.ts`): tipos, rangos, IDs y ajustes válidos (V1.30, V2.5); lo inválido se descarta y se registra | V2 | hecho | 1138 unitarios y test de contrato con las filas reales de la app; cuatro rondas (fechas, topes, UUID) |
| V3.5 | Paso de las tablas locales a los documentos de Firestore y de vuelta (domain-model §5), sin subir intentos, calibraciones ni catálogo | V3.3, V3.4 | hecho | 1243 unitarios; tres rondas (documento corrupto = «no traído», solo la lista propia, filas validadas al subir) |
| V3.6 | Cliente de Firestore inyectable con importación diferida (leer y escribir en lote); CSP de `public/_headers` para Firestore; `grep -rl grpc dist` vacío | V3.1, V3.5 | hecho | 34 tests de reglas contra el emulador y build sin gRPC; tres rondas (registro de Firestore en silencio, ids, plazos, lotes, reglas con ids válidos) |
| V3.7a | Esquema Dexie v4 con `puntosDebilesOtros` (los de otros dispositivos, V3-D10) e Inicio elige el principal entre todos | V3.2 | hecho | Migración v3→v4 y tests de Inicio; una ronda (copias del propio dispositivo, fallo aislado de la lectura) |
| V3.7b | Sincronizar: bajar, fusionar, guardar en local y subir solo lo que cambia, con el estado en `sincronizacion` | V3.5, V3.6, V3.7a | hecho | 1334 unitarios (48 de sincronizar, con carreras y dos dispositivos), 34 de reglas y 127 e2e; cinco rondas de revisión |
| V3.8a | El `uid` en la sesión y un proveedor que observa la sesión desde el arranque (V3-D11); `useSesion` usa esa sesión; al salir se deja de sincronizar | V3.7b | hecho | 1412 unitarios y 127 e2e; dos rondas (cola de la cuenta anterior tras salir, crítico) |
| V3.8b | Disparadores: al entrar, al terminar cada intento, al guardar ajustes y al recuperar la conexión (V3-D2) | V3.8a | hecho | Tests de cada disparador; dos rondas (faltaba sincronizar al entrar, crítico) |
| V3.9 | Estado de la sincronización en Ajustes (sin cuenta, sincronizado con la hora, pendiente, error) en lugar de «Llega más adelante»; textos en es, ca y en | V3.8b | hecho | Test de componente y e2e de Ajustes |
| V3.10 | Exportar en Ajustes · «Tus datos» (formato `solfa-exportacion` v1, domain-model §7) | V3.2 | hecho | Unitarios del formato y e2e que descarga el JSON |
| V3.11 | Importar en Ajustes · «Tus datos»: validar, fusionar con M6 sin borrar y añadir los intentos por id | V3.3, V3.4, V3.10 | hecho | Unitarios (exportar, borrar e importar recupera todo; archivo inválido o enorme se rechaza) y e2e |
| V3.12 | **Tuyo, en la consola de Firebase:** crear la base de Firestore (plan gratuito, Europa) y publicar las reglas con tu `uid` (te guío paso a paso) | V3.1 | hecho | Desde la vista previa, tu cuenta sincroniza; otra cuenta recibe rechazo |
| V3.13 | Prueba del slice en el móvil y el PC (§2, V3) | Todos | hecho | Lección superada sin conexión en el móvil aparece en el PC; exportar, borrar e importar recupera todo |

### Troceado de V4

**APROBADO el 2026-12-04.** Rama de todos: `feat/V4-partitura-repertorio`, un commit por troceo. Decisiones: arreglos propios de melodías de dominio público (V4-D1), 6 obras en V4 (V4-D2), acompañamiento de segunda guitarra (V4-D3), obras libres en Repertorio con lección sugerida (V4-D4). `security-auditor` con `opus` en V4.2 (dependencia nueva, CSP y archivos) y V4.4 (carga de archivos en el catálogo).

**Decisiones técnicas (Claude, vetables):**
- **V4-D5:** `@coderline/alphatab` **1.9.0** (última estable, MPL-2.0), cargado de forma diferida: solo al abrir una partitura o una obra. El soundfont, las fuentes de notación y los workers de alphaTab se guardan en la PWA para usarlos sin conexión; antes de instalarlo se comprueban la licencia del soundfont y el peso.
- **V4-D6:** la lista de notas de cada obra se genera **al preparar el paquete** con un script (`npm run contenido`) que lee el MusicXML con el importador de alphaTab y escribe un JSON junto a él; un test comprueba que el JSON coincide con lo que sale del MusicXML (nunca se edita a mano, M3). Así la app no carga alphaTab al arrancar.
- **V4-D7:** cada obra lleva dos pistas en el mismo MusicXML: la tuya (melodía, la que se evalúa) y la segunda guitarra (acompañamiento). La lección sugerida y el registro de licencia (fuente y licencia, que ya existen en `Elemento`) van en el paquete; los títulos y la nota de licencia, en `textos.<idioma>.json`.
- **V4-D8:** la vista de juego sigue siendo el reloj; el acompañamiento de alphaTab se arranca, se para y se ajusta al tempo desde ese reloj (tech-stack §3). En práctica, cuando la pista espera tu nota, el acompañamiento se pausa.

**En paralelo** (cuando se cumplen sus dependencias): V4.1 (maquetas) y V4.2 (alphaTab) no se tocan entre sí; V4.5a y V4.5b (contenido) pueden ir mientras se hacen V4.6 y V4.7.

| ID | Tarea | Depende de | Estado | Verificación |
|---|---|---|---|---|
| V4.1 | Maquetas de P10 (Repertorio), P9 (partitura y tablatura, con volumen y silencio de tu parte) y la tira de partitura de la vista de juego del PC, en claro y oscuro, con el sistema de diseño (D11) | — | hecho | Aprobadas por ti el 2026-12-04 (lienzo «Solfa · V4 Repertorio y partitura», copia en `design/mockups/v4-repertorio/`) |
| V4.2 | Instalar alphaTab 1.9.0 (licencias y peso comprobados) y un envoltorio mínimo en `src/notation/` que dibuja un MusicXML de prueba con los colores del sistema de diseño, cargado de forma diferida; PWA y CSP para sus workers, fuentes y soundfont | V2 | hecho | 1532 unitarios y 143 e2e (partitura en claro, oscuro y sin conexión); build: chunk principal sin alphaTab, precaché 47 entradas (4104 KiB, +1,6 MB de alphaTab y Bravura) |
| V4.3 | Script `npm run contenido`: MusicXML → lista de notas esperadas (domain-model §3) con el importador de alphaTab, solo de tu pista; test de coherencia | V4.2 | hecho | 1584 unitarios (conversor estricto, V4-D10) y test del script; tres rondas de revisión (traste deducido sin avisar, saltos y repeticiones, ligaduras) |
| V4.4 | Obras en el paquete: `Elemento` de tipo `obra` con archivo original, lista de notas, lección sugerida, fuente y licencia; carga en el catálogo (`cargarCatalogo`) | V4.3 | hecho | 1611 unitarios (carga, versión efectiva con la huella de las obras, paquete real validado en CI) y 143 e2e |
| V4.5a | Contenido: 3 arreglos (melodía y segunda guitarra) en MusicXML, con títulos y licencia en es, ca y en | V4.3 | hecho | Aprobadas por ti el 2026-12-04; 1623 unitarios (posiciones y duraciones enseñadas), 143 e2e (WebKit incluido) |
| V4.5b | Contenido: las otras 3 obras | V4.3 | hecho | Aprobadas por ti el 2026-12-04; 1629 unitarios, 143 e2e (con la carpeta temporal en E:), `npm run contenido`: 6 obras sin errores |
| V4.6 | Repertorio (P10): lista de obras con autor, lección sugerida, estrellas y su registro de licencia | V4.1, V4.4 | hecho | 1659 unitarios y 149 e2e (Repertorio con las 6 obras, ficha con licencia, ids no válidos) |
| V4.7 | Vista de partitura y tablatura (P9) de una obra, en claro y oscuro, con volumen del acompañamiento y silencio de tu parte | V4.1, V4.2, V4.4 | hecho | 1668 unitarios y 155 e2e (partitura en claro y oscuro, fallo de lectura y de alphaTab sin tumbar la ficha) |
| V4.8a | Tocar una obra en la vista de juego, en práctica y en actuación, con la evaluación de siempre | V4.4 | hecho | 1681 unitarios y 157 e2e (tocar una obra en práctica y actuación con micrófono simulado) |
| V4.8b1 | Sonido de guitarra FluidR3 (solo la guitarra, V4-D14) y «Escuchar la obra» en la ficha, con volumen y «Que suene mi parte» | V4.7 | hecho | 1737 unitarios y 160 e2e; guitarra de 148.878 bytes fuera de la precaché (caché `solfa-sonido` tras el primer uso) |
| V4.8b2 | Acompañamiento sincronizado con la vista de juego (V4-D8): avanza en actuación y espera tu nota en práctica | V4.8a, V4.8b1 | hecho | Tests del controlador y e2e |
| V4.9 | Tira de partitura sincronizada debajo de la vista de juego en el PC | V4.1, V4.8b2 | hecho | 1777 unitarios y 168 e2e (tira en actuación y práctica, sin tira en ejercicios ni en el móvil); desplazamiento comprobado en Chromium con Amazing Grace |
| V4.11 | Arreglo de tu prueba en el móvil: el aviso de auriculares lleva «Aceptar» (V4-D19) y «Te espero» va en la barra de abajo (V4-D20) | V4.8b2, V4.9 | hecho | 1786 unitarios y 172 e2e (a 740×360: aviso en la tarjeta de inicio, «Empezar» pulsable y la tarjeta cabe entera; «Te espero» fuera de la pista); capturas a 740×360, 844×390 y PC |
| V4.10 | Prueba del slice en el móvil y el PC (§2, V4) | Todos | hecho | Probado por ti en el móvil y el PC el 2026-12-07, en producción y tras V4.11: abrir una obra, ver partitura y tablatura, tocarla con acompañamiento en práctica y actuación, consultar su licencia; sin conexión |

## 4. Fases posteriores al MVP

Sin orden fijo: se ordenan después de usar el MVP (R1).

| Fase | Contenido |
|---|---|
| Acordes en guitarra | `basic-pitch` (S6), medido en los móviles; lecciones de acordes (R-ACORDE) |
| Bajo | Vista de juego y grado 1 de bajo |
| Piano | *(rev. 1)* El primer slice se adelanta como **P1** (§2; *rev. 2*: detrás de V5). Queda para después: MIDI en Android y Windows, las dos manos a la vez y el resto del grado 1 |
| Voz | Curva de altura, afinación (R-VOZ), resultado "desafinada"; grado 1 |
| Importador | Guitar Pro, MusicXML y MIDI, con grado propuesto, versiones y letra (R-IMP, M10) |
| Itinerario de conservatorio | El segundo itinerario (P2, R-ITIN) sobre el contenido ya hecho |
| Grados 2–8 | Contenido por instrumento y grado |

## 5. Cambios

| Fecha | Versión | Cambio |
|---|---|---|
| 2026-11-26 | — | Primera versión |
| 2026-12-03 | rev. 2 (APROBADA) | R9: se acaba antes la guitarra; P1 pasa de justo detrás de V1 a detrás de V5, sigue en el MVP; §1 orden y §2 tabla (la sección P1 no cambia) |
| 2026-12-02 | rev. 1 (APROBADA) | El piano se adelanta como slice **P1 · Piano por micrófono**, justo después de V1 (spec del piano, PN1–PN6); §1 orden, §2 tabla y sección P1, §4 fila de piano |
