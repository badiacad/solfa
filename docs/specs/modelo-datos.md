# Spec: Modelo de datos de Solfa

| Campo | Valor |
|---|---|
| Feature | Definir el modelo de datos |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-26): alcance aprobado; dudas M1–M10 resueltas |
| Rama | `docs/spec-modelo` (se crea tras aprobar) |
| Depende de | `docs/tech-stack.md` y `docs/business-logic.md` (aprobados el 2026-11-25) |
| Fecha | 2026-11-26 |

## 1. Contexto

Ya está decidido **dónde** se guardan los datos y **qué reglas** los producen:

| Ya decidido | Sale de |
|---|---|
| Todo se guarda en el dispositivo, en IndexedDB con Dexie, y la app funciona sin conexión | S7, D6 |
| Solo el progreso se sincroniza, con Firebase (Cloud Firestore), con tu cuenta de Google y reglas que solo te dejan entrar a ti | P1, S8, S14 |
| El catálogo y los archivos importados **no** se suben a Firebase | P1 |
| El catálogo se descarga por partes, por los límites de almacenamiento de iOS | §3.7 del producto |
| El progreso debe poder exportarse, porque Safari puede borrar los datos de una web | §6 del producto |
| La calibración se guarda por dispositivo y equipo de audio | R-CAL-2 |
| Fallos con tipo y sitio, para los puntos débiles de las últimas 5 sesiones | R-PRAC-3, R-STAT-3 |
| Ejercicios y obras con etiqueta de grado y de curso, compartidos entre itinerarios | P2, R-ITIN-2 |
| Importadas con grado propuesto y corregible, y versiones y ejercicios pendientes de revisión | R-IMP |

Falta decidir **qué forma** tienen esos datos.

## 2. Objetivo

Dejar escrito en `docs/domain-model.md` qué datos guarda Solfa: sus tablas de Dexie, con sus campos e índices, y su documento de Firestore. Debe decir también cómo se identifican, cómo se sincronizan, cómo se exportan y cómo cambian entre versiones.

Criterio: con `domain-model.md` aprobado, el primer slice se puede programar sin decidir cómo guardar nada.

## 3. Alcance

- **Catálogo:** instrumentos, itinerarios, grados y cursos, lecciones, ejercicios y obras, y cómo llegan a la app.
- **Canciones importadas:** el archivo original, su análisis, su grado y sus versiones y ejercicios generados.
- **Progreso:** intentos, resultados, estrellas, lecciones superadas y pruebas de nivel.
- **Fallos y estadísticas:** tiempo de práctica, racha y puntos débiles.
- **Ajustes:** itinerario, objetivo diario, idioma y calibraciones.
- **Sincronización:** qué va a Firestore, con qué forma y cómo se resuelven los conflictos.
- **Exportación e importación** del progreso.
- **Identificadores y versiones:** cómo se nombra cada cosa y cómo cambia el esquema sin perder datos.

## 4. No alcance

- Las reglas que calculan los datos (están en `business-logic.md`).
- El contenido concreto del temario: qué lecciones hay en cada grado.
- Cómo se ven los datos en pantalla (va en `ui.md`).
- El código de Dexie y de Firebase (va en los slices).

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/modelo-datos.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/domain-model.md` y `.html` | Documento final, cuando estén resueltas las dudas |
| `docs/context.md` | Se actualiza con cada duda resuelta |

## 6. Riesgos

- **Cambios de contenido que rompen el progreso:** si una lección cambia de identificador, se pierde lo superado. Se mitiga con identificadores estables (M1).
- **Borrado de datos en iOS:** Safari puede borrar IndexedDB si la web no está instalada o no se usa en semanas. Se mitiga instalando la PWA, pidiendo almacenamiento persistente y con la exportación (M8).
- **Conflictos de sincronización:** practicar sin conexión en dos dispositivos puede dar datos distintos del mismo progreso (M6).
- **Cuotas del plan gratuito de Firestore:** se mitiga subiendo resúmenes, no cada nota, y agrupando las escrituras.
- **Espacio en el dispositivo:** las importadas y el catálogo ocupan. Se mitiga descargando por partes (M2).

## 7. Dudas (se preguntan de una en una)

Las marcadas con *(primer slice)* hacen falta para el primer slice. Las demás pueden decidirse ahora o en el slice de sincronización o de importación.

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| M1 | **Identificadores del catálogo** *(primer slice)* | Legibles y estables (por ejemplo `gtr.g1.l03`), que no cambian nunca / Aleatorios (UUID) / Por posición (número de orden) | Legibles y estables: el progreso apunta a ellos y sobrevive a los cambios de contenido; la versión del contenido se guarda aparte | ✅ **Legibles y estables** (por ejemplo `gtr.g1.l03`), que no cambian nunca; la versión del contenido va aparte. Un test comprueba que no se repiten ni desaparecen sin aviso |
| M2 | **Cómo llega el catálogo a la app** *(primer slice)* | Paquetes estáticos por instrumento y grado, publicados con la app y descargados al entrar en ese grado / Todo dentro de la app / Descarga completa la primera vez | Paquetes por instrumento y grado: se descarga solo lo que usas, cabe en iOS y queda disponible sin conexión | ✅ **Paquetes estáticos por instrumento y grado**, descargados al entrar en ese grado y guardados para usarlos sin conexión. El grado 1 de cada instrumento viene incluido, y desde ajustes se pueden descargar otros por adelantado |
| M3 | **Formato de las obras y ejercicios** *(primer slice)* | Solo el archivo original (MusicXML o Guitar Pro), leído por alphaTab cada vez / Solo un formato propio de notas / Los dos: original para la partitura y formato propio para la evaluación | Los dos: alphaTab dibuja el original, y la evaluación usa una lista propia de notas esperadas (tono, octava, momento y duración) derivada de él, rápida de leer en tiempo real | ✅ **Los dos:** el original para alphaTab y una lista propia de notas esperadas (tono, octava, momento, duración, cuerda y traste), generada siempre desde el original. Las versiones simplificadas y los ejercicios generados usan el formato propio |
| M4 | **Qué se guarda de cada intento** *(primer slice)* | Solo el resumen (puntuación, estrellas y desglose) / El resumen y el resultado de cada nota / También el audio grabado | El resumen y el resultado de cada nota (tipo de fallo y sitio), sin audio: es lo que necesitan los puntos débiles y el resumen del modo práctica | ✅ **El resumen y el resultado de cada nota** (tipo de fallo y sitio), sin audio |
| M5 | **Qué se sincroniza en Firestore** | Solo lo superado y las mejores puntuaciones / Además los ajustes y las estadísticas diarias / Todo, intentos incluidos | Lo superado, mejores puntuaciones y estrellas, estadísticas diarias, puntos débiles resumidos y ajustes. No se suben la calibración (es de cada dispositivo), los intentos nota a nota ni las importadas | ✅ **Progreso y ajustes:** lo superado, mejores puntuaciones y estrellas, estadísticas diarias, puntos débiles resumidos e itinerario, objetivo diario e idioma. Sin calibración, intentos nota a nota ni importadas |
| M6 | **Conflictos de sincronización** | La última escritura gana / Fusión por reglas según el dato / Preguntarte cada vez | Fusión por reglas: lo superado nunca se pierde, estrellas y puntuación se quedan con la mejor, los minutos de cada dispositivo se suman y en los ajustes gana el último cambio | ✅ **Fusión por reglas:** superado nunca se pierde, estrellas y puntuación se quedan con la mejor, los minutos de cada dispositivo se suman y en ajustes gana el último cambio. El orden de sincronización no cambia el resultado |
| M7 | **Forma del progreso en Firestore** | Un único documento por usuario / Un documento raíz por usuario y subcolecciones (por instrumento y por mes de estadísticas) | Documento raíz y subcolecciones: un documento de Firestore admite como máximo 1 MiB, y el progreso de años de práctica podría pasarlo. Matiza el "un documento por usuario" anotado en S14 | ✅ **Documento raíz por usuario con subcolecciones:** progreso por instrumento y estadísticas por mes. Cada sincronización escribe solo lo que cambió. Matiza S14 |
| M8 | **Exportar e importar el progreso** | Solo exportar / Exportar e importar un archivo / Nada (confiar en Firebase) | Exportar e importar un archivo JSON con todo (progreso, ajustes e historial local), para copias y por si Safari borra los datos | ✅ **Exportar e importar un archivo JSON** con progreso, ajustes, historial local y calibraciones, con número de versión del formato. Al importar se fusiona con las reglas de M6 |
| M9 | **Cuánto historial se guarda en el dispositivo** | Todo para siempre / Detalle nota a nota de las sesiones recientes y resúmenes para siempre / Solo las últimas semanas | Detalle nota a nota de los últimos 90 días y resúmenes de cada intento para siempre: cubre los puntos débiles y las estadísticas sin llenar el dispositivo | ✅ **Detalle nota a nota de los últimos 90 días** (valor inicial) **y resumen de cada intento para siempre.** El detalle antiguo se borra solo |
| M10 | **Importadas en otro dispositivo** (no se suben a Firebase, P1) | Solo en el dispositivo donde se importan / Incluidas en la exportación para pasarlas a otro / Volver a importar el archivo en cada dispositivo | Solo en su dispositivo, pero incluidas en la exportación; y si importas el mismo archivo en otro, se reconoce por su huella y recupera su progreso | ✅ **Solo en su dispositivo, incluidas en la exportación (opcional)**, y reconocidas por su huella SHA-256 al importarlas en otro: recuperan progreso, grado corregido y versiones revisadas. Su progreso se sincroniza bajo la huella |

## 8. Criterio de aceptación

- Las dudas M1–M10 están resueltas y anotadas aquí y en `docs/context.md`.
- `docs/domain-model.md` y su HTML están escritos y aprobados, con las tablas de Dexie (campos e índices), la forma de Firestore, los identificadores, la sincronización, la exportación y las versiones del esquema.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
