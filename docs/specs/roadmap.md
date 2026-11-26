# Spec: Roadmap de vertical slices de Solfa

| Campo | Valor |
|---|---|
| Feature | Definir el roadmap del MVP por vertical slices |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-26): dudas R1–R7 resueltas y documento final `docs/roadmap.md` aprobado |
| Rama | `docs/spec-roadmap` (se crea tras aprobar) |
| Depende de | Spec del producto, `docs/tech-stack.md`, `docs/business-logic.md`, `docs/domain-model.md` y `docs/ui.md` (aprobados) |
| Fecha | 2026-11-26 |

## 1. Contexto

Con producto, stack, lógica, modelo de datos e interfaz aprobados, falta decidir **en qué orden se construye Solfa** y **cómo se trocea cada entrega**. Lo que ya está decidido y condiciona el roadmap:

| Ya decidido | Sale de |
|---|---|
| Desarrollo por vertical slices: cada entrega se abre, se usa y se prueba en los dispositivos; el primero es el mínimo de punta a punta | D10 |
| Primer slice: guitarra con notas sueltas (calibración, afinador, un ejercicio de grado 1 en práctica y actuación, app instalada por HTTPS) | P3 |
| En el primer slice se comprueba Cloudflare Access con la PWA instalada y sin conexión, y el inicio de sesión de Google en la PWA de iOS | P5, S8, S9 |
| Acordes (`basic-pitch`) llegan después del primer slice | S6 |
| Cada pantalla tiene su maqueta aprobada antes de programarla; las del primer slice ya lo están | D11, `docs/ui.md` |
| Repertorio pequeño y muy revisado, que crece con cada slice | P6 |
| Textos separados del código desde el primer slice; tres idiomas | P4, S10 |
| Tests de audio con grabaciones reales guardadas, nunca con el micrófono en vivo | S11 |

## 2. Objetivo

Dejar escrito en `docs/roadmap.md`:

- la **lista de slices** del MVP, en orden, cada uno con su objetivo, alcance, no alcance, dependencias e instrucciones de prueba;
- el **troceado del primer slice**, con la tabla de troceos (`| ID | Tarea | Rama | Depende de | Estado | Verificación |`);
- cómo se marca el estado de cada slice y troceo.

Criterio: con `roadmap.md` aprobado se puede empezar el primer slice por su prompt de feature (puerta 2), sin decidir nada de orden ni de alcance por el camino.

## 3. Alcance

- Orden y contenido de los slices del MVP.
- Qué se considera el **MVP** (dónde termina el roadmap de esta fase).
- Troceado detallado del primer slice. Los demás slices se trocean al empezarlos, con su propia aprobación.
- Instrucciones de prueba de cada slice: qué abrir, qué hacer y qué debería verse, en el Android y en el PC.
- Reglas de ramas y PR por slice o troceo.

## 4. No alcance

- El código y los prompts C.O.D.I.G.O (van en las puertas 2 y 4 de cada slice).
- El texto del temario y las obras concretas del repertorio.
- Las maquetas de los slices posteriores (se hacen en su slice, D11).
- Fechas: el roadmap ordena, no pone plazos.

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/roadmap.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/roadmap.md` y `.html` | Documento final, cuando estén resueltas las dudas |
| `docs/context.md` | Se actualiza con cada duda resuelta |

## 6. Riesgos

- **Primer slice demasiado grande:** junta la base técnica (PWA, Cloudflare, idiomas, datos locales) con el audio y la vista de juego. Se mitiga troceándolo fino y midiendo el audio pronto, antes de pulir pantallas.
- **Audio en iOS:** retardo y limitaciones de Safari. Se mide en el primer slice, antes de construir encima.
- **Contenido:** el temario y el repertorio son mucho trabajo de redacción y revisión. Si se deja todo para el final, el MVP no se puede usar para aprender de verdad.
- **Acordes por micrófono:** pueden no ser fiables. Conviene medirlos pronto en un slice propio, antes de escribir temario que dependa de ellos.

## 7. Slices (borrador, a confirmar con las dudas)

| # | Slice | Qué se puede probar al terminar |
|---|---|---|
| V1 | **Guitarra, notas sueltas** (P3) | La app instalada en el móvil desde Cloudflare: primer uso, calibración, afinador, inicio, temario mínimo, una lección de grado 1 con sus ejercicios en práctica y actuación, y su resultado |
| V2 | Grado 1 de guitarra completo | Todas las lecciones del grado 1, desbloqueo, prueba de nivel, objetivo diario y racha |
| V3 | Progreso en la nube | Inicio de sesión con Google, sincronización con Firestore entre el móvil y el PC, y exportar o importar |
| V4 | Partitura, tablatura y repertorio | Vista de partitura y tablatura (alphaTab), acompañamiento y las primeras obras de grado 1 |
| V5 | Herramientas y estadísticas | Metrónomo, estadísticas y puntos débiles convertidos en ejercicios |
| V6 | Acordes en guitarra | Detección de acordes con `basic-pitch` y lecciones de acordes |
| V7 | Bajo | Vista de juego y grado 1 de bajo |
| V8 | Piano | Vista sobre las teclas, MIDI en Android y Windows, micrófono en iOS, y grado 1 |
| V9 | Voz | Curva de altura, afinación (R-VOZ) y grado 1 |
| V10 | Importador | Guitar Pro, MusicXML y MIDI, con grado propuesto, versiones y letra |
| V11 | Itinerario de conservatorio | El segundo itinerario (P2) sobre el contenido ya hecho |

Los grados 2 a 8 de cada instrumento serían slices de contenido posteriores al MVP, salvo que las dudas digan otra cosa.

## 8. Dudas (se preguntan de una en una)

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| R1 | **Hasta dónde llega el MVP** | Solo V1 y V2 (guitarra usable) / V1–V5 (guitarra completa en grado 1, con nube, partitura y herramientas) / V1–V11 (los cuatro instrumentos, importador e itinerarios) | V1–V5: una guitarra completa y usable de verdad; el resto, como fases siguientes, se ordena cuando se haya usado | ✅ **V1–V5:** guitarra completa en grado 1 (temario, nube, partitura y tablatura, repertorio, metrónomo y estadísticas). V6–V11 y los grados 2–8 son fases posteriores, que se ordenan tras usar el MVP |
| R2 | **Orden dentro del MVP** (V2–V5; con R1, los demás instrumentos quedan fuera) | Temario primero: V2 grado 1 → V3 nube → V4 partitura y repertorio → V5 herramientas / Nube primero: V3 antes que V2, para no perder progreso entre el móvil y el PC / Partitura y repertorio primero: V4 antes que V2 | Temario primero: es lo que más se usa para aprender cada día; la nube puede esperar porque el progreso ya se guarda en cada dispositivo | ✅ **Temario primero:** V1 → V2 (grado 1 completo) → V3 (nube) → V4 (partitura y repertorio) → V5 (herramientas y estadísticas). Hasta V3, cada dispositivo guarda su progreso |
| R3 | **Contenido de la lección del primer slice** | Una lección con 3 ejercicios (como la maqueta) / Las 3 primeras lecciones del grado 1 / Solo un ejercicio (P3 literal) | Las 3 primeras lecciones: permite probar el desbloqueo y el temario mínimo de las maquetas, sin escribir aún todo el grado | ✅ **Las 3 primeras lecciones** del grado 1 de guitarra, cada una con sus ejercicios. Así se prueban el desbloqueo y el temario mínimo de las maquetas; el resto del grado llega en V2 |
| R4 | **Idiomas en el primer slice** | Los tres desde V1 / Español en V1 y catalán e inglés en V2 / Español hasta terminar el grado 1 | Los tres desde V1 en la interfaz; el texto de las lecciones, en español primero y traducido al cerrar cada lección | ✅ **Interfaz en los tres idiomas desde V1; lecciones primero en español**, traducidas al catalán y al inglés al cerrar cada lección |
| R5 | **Inicio de sesión de Google en el primer slice** (S8 pide comprobarlo en iOS) | Solo la prueba técnica en V1, sin sincronizar / Sincronización completa en V1 / Dejarlo todo para V3 | Solo la prueba técnica en V1 (entrar y salir en la PWA de iOS); la sincronización en V3 | ✅ **Solo la prueba técnica en V1:** entrar y salir con Google en la PWA instalada (iOS, Android y PC), sin sincronizar nada. La sincronización con Firestore llega en V3 |
| R6 | **Quién escribe el temario** | Lo redacto yo en borrador y tú lo revisas / Lo escribes tú / Mixto por lección | Lo redacto yo, siguiendo el marco del itinerario, y tú lo revisas y apruebas antes de cada slice | ✅ **Claude redacta y el usuario revisa:** cada lección se redacta en borrador siguiendo el marco del itinerario, con contenido propio (D3), y el usuario la revisa y aprueba antes de cerrar el slice |
| R7 | **Ramas y PR** | Una rama y una PR por slice / Una por troceo / Una por slice con un commit por troceo | Una rama y una PR por slice, con un commit por troceo: cada troceo se revisa y se puede revertir por separado | ✅ **Una rama y una PR por slice, con un commit por troceo.** Rama `feat/V<n>-<slug>` desde `origin/main` (Solfa no usa Jira; el ID es el del slice). La PR se fusiona cuando el slice entero se puede probar |

## 9. Criterio de aceptación

- Las dudas R1–R7 están resueltas y anotadas aquí y en `docs/context.md`.
- `docs/roadmap.md` y su HTML están escritos y aprobados, con los slices ordenados y el primero troceado.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
