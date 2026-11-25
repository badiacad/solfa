# Spec: Lógica de negocio de Solfa

| Campo | Valor |
|---|---|
| Feature | Definir la lógica de negocio |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-25): alcance aprobado; dudas L1–L14 resueltas |
| Rama | `docs/spec-logica` (se crea tras aprobar) |
| Depende de | Spec del producto (aprobada el 2026-11-25) y `docs/tech-stack.md` (aprobado el 2026-11-25) |
| Fecha | 2026-11-25 |

## 1. Contexto

La spec del producto dice **qué** hace Solfa. Falta decidir **con qué reglas** lo hace: cuándo una nota cuenta como acertada, cómo se puntúa y cómo se avanza por el temario. Esas reglas son las que hacen que la app corrija "igual de bien que Yousician" (D2), y son el primer bloque que hay que probar con tu guitarra.

Lo que la spec del producto ya fija y estas reglas tienen que concretar:

| Necesidad | Sale de |
|---|---|
| Respuesta al momento: acierto, nota equivocada, adelantada o atrasada, desafinada | §3.1 |
| Calibración del retardo, repetida al cambiar de micrófono o auriculares | §3.1 |
| Modo práctica: espera a que toques bien; tempo bajo, bucles y secciones | §3.2 |
| Modo actuación: a tempo, con puntuación y estrellas desglosadas en notas, ritmo y afinación | §3.2 |
| Lección con objetivo de puntuación y desbloqueo de la siguiente | §3.3 |
| Dos itinerarios a elegir al arrancar, con ejercicios compartidos | §3.3, P2 |
| Importadas: dificultad, grado, versiones simplificadas y ejercicios de los pasajes difíciles | §3.5, D5 |
| Estadísticas: tiempo, racha, puntuaciones y puntos débiles | §3.6 |

## 2. Objetivo

Dejar escritas en `docs/business-logic.md` las reglas de evaluación, puntuación y progreso, con un identificador para cada una, de modo que el código y los tests las citen.

Criterio: con `business-logic.md` aprobado, el primer slice (guitarra con notas sueltas) se puede programar y probar sin inventar ninguna regla.

## 3. Alcance

- **Evaluación de cada nota:** tono, octava, ritmo y, en voz, afinación sostenida.
- **Calibración del retardo:** cuándo se pide y cuándo se repite.
- **Modo práctica:** qué significa "esperar", qué se registra y si puntúa.
- **Modo actuación:** cálculo de la puntuación, su desglose y las estrellas.
- **Progreso en el temario:** objetivo de cada lección, desbloqueo, saltar niveles y cambio de itinerario.
- **Estadísticas:** qué cuenta como práctica, la racha y los puntos débiles.
- **Canciones importadas:** cómo se asigna el grado, cómo se simplifican y cómo se sacan ejercicios.
- **Acordes:** cuándo un acorde cuenta como acertado (se aplicará en su slice).

Los valores numéricos (milisegundos, cents, porcentajes) se dejan como **valores iniciales** que se ajustan al probar cada slice con grabaciones reales. Cuando cambien, se actualiza `business-logic.md`.

## 4. No alcance

- Cómo se detecta el tono, los ataques o los acordes (eso es técnico y ya está en `tech-stack.md`).
- El contenido del temario: qué lecciones hay en cada grado (va en documentos de contenido, por slices).
- Las tablas donde se guarda todo (van en `domain-model.md`).
- Cómo se ve cada cosa en pantalla (va en `ui.md`).

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/logica-negocio.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/business-logic.md` y `.html` | Documento final, cuando estén resueltas las dudas |
| `docs/context.md` | Se actualiza con cada duda resuelta |

## 6. Riesgos

- **Reglas demasiado estrictas o demasiado blandas:** si corrige de más, frustra; si corrige de menos, no enseña. Se mitiga con valores iniciales ajustables y probándolos en cada slice.
- **El retardo del audio cambia entre dispositivos:** las ventanas de ritmo solo son justas si la calibración es buena. Hay que medirlo en tu móvil y en el PC.
- **Errores de detección que parecen errores tuyos:** una nota mal detectada no debe contar como fallo tuyo sin más. Se mitiga con márgenes y probando con grabaciones reales.
- **Análisis de dificultad de las importadas:** un grado automático puede equivocarse. Conviene que puedas corregirlo.

## 7. Dudas (se preguntan de una en una)

Las marcadas con *(primer slice)* hacen falta para el primer slice. Las demás se pueden decidir ahora o en su slice.

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| L1 | **Tono de una nota** en guitarra, bajo y piano *(primer slice)* | Basta con la nota correcta (redondeando al semitono) / Nota correcta y además afinada dentro de un margen / Exigencia que sube con el grado | Basta con la nota correcta: en estos instrumentos la afinación depende del instrumento, no de cómo tocas. La afinación se cuida con el afinador | ✅ **Basta con la nota correcta**, redondeando al semitono más cercano. Antes del ejercicio se avisa si el instrumento está desafinado |
| L2 | **Octava** *(primer slice)* | Exacta siempre / Cualquier octava en los primeros grados / Configurable | Exacta en guitarra, bajo y piano, porque la posición en el mástil o el teclado es parte de lo que se aprende | ✅ **Exacta siempre.** Tocarla en otra octava es un fallo propio, "octava equivocada", distinto de "nota equivocada" |
| L3 | **Ventana de ritmo:** cuándo una nota va a tiempo, adelantada o atrasada *(primer slice)* | Margen fijo en milisegundos / Margen proporcional al tempo / Margen que se estrecha con el grado | Proporcional al tempo y más estricto en grados altos, con valores iniciales que se ajustan al probar | ✅ **Proporcional al tempo y más estrecha en grados altos**, medida con el retardo ya descontado. Valores iniciales en `business-logic.md`, ajustados en el primer slice |
| L4 | **Calibración del retardo:** cuándo se pide *(primer slice)* | Solo la primera vez / La primera vez en cada dispositivo y cuando cambie la entrada o salida de audio, y a mano cuando quieras / Antes de cada sesión | La primera vez en cada dispositivo, al detectar un cambio de micrófono o auriculares, y a mano desde ajustes | ✅ **La primera vez en cada dispositivo, al detectar un cambio de micrófono o auriculares, y a mano desde ajustes.** Se guarda por dispositivo y equipo de audio, y no se repite al volver a uno ya calibrado |
| L5 | **Modo práctica:** qué pasa al fallar *(primer slice)* | Espera a la nota correcta y no puntúa / Espera y además puntúa los intentos / No espera, solo marca el fallo | Espera a la nota correcta sin puntuar; guarda los fallos para las estadísticas y los puntos débiles | ✅ **Espera a la nota correcta y no puntúa.** Al terminar, resumen sin nota (pasajes más fallados y tempo sugerido); los fallos van a estadísticas y puntos débiles |
| L6 | **Puntuación del modo actuación** *(primer slice)* | Porcentaje de notas acertadas / Media ponderada de notas, ritmo y afinación / Puntos por nota según precisión, con bonus por rachas | Media ponderada de notas, ritmo y afinación (de 0 a 100), mostrando el desglose. Sin bonus de racha, que premia el juego más que la música | ✅ **Media ponderada de notas, ritmo y afinación, de 0 a 100**, con el desglose a la vista y sin bonus de racha. En guitarra, bajo y piano la afinación no cuenta (L1) y su peso pasa a notas y ritmo. Pesos iniciales en `business-logic.md` |
| L7 | **Estrellas** *(primer slice)* | 3 estrellas / 5 estrellas / Sin estrellas, solo la puntuación | 3 estrellas con umbrales fijos de puntuación: claras y fáciles de leer | ✅ **3 estrellas** con umbrales fijos de puntuación (umbrales iniciales en `business-logic.md`) |
| L8 | **Objetivo y desbloqueo de lecciones** | Lineal: la siguiente se abre al llegar al objetivo / Lineal, con prueba de nivel para saltar / Todo abierto | Lineal, con una prueba de nivel para saltar grados o cursos que ya dominas | ✅ **Lineal, con prueba de nivel para saltar** un grado o curso. El objetivo de cada lección se expresa en estrellas y lo fija cada lección |
| L9 | **Cambio de itinerario** (exámenes graduados ↔ conservatorio) | No se puede / Se puede, y los ejercicios compartidos cuentan en los dos / Se puede, empezando de cero | Se puede cambiar, y lo ya superado en ejercicios compartidos cuenta en los dos | ✅ **Se puede cambiar desde ajustes, conservando lo superado** en ejercicios compartidos. Te coloca en el primer grado o curso incompleto, con opción de prueba de nivel (L8) |
| L10 | **Estadísticas:** qué cuenta como día de práctica para la racha, y qué es un punto débil | Cualquier práctica / Un mínimo de minutos al día / Un objetivo diario que eliges | Un objetivo diario de minutos que eliges tú; punto débil = nota, paso o técnica que fallas a menudo | ✅ **Objetivo diario de minutos que eliges tú** (y puedes cambiar). Punto débil = fallo repetido en las últimas sesiones, por tipo: nota, octava, ritmo, afinación y técnica |
| L11 | **Voz: afinación de una nota** (slice de voz) | Acierto si empieza afinada / Porcentaje del tiempo dentro de un margen / Margen y además estabilidad | Porcentaje del tiempo sostenido dentro de un margen, admitiendo el vibrato natural | ✅ **Porcentaje del tiempo sostenido dentro de un margen**, admitiendo el vibrato natural y más exigente en grados altos. Margen y porcentaje iniciales en `business-logic.md` |
| L12 | **Acordes: cuándo cuenta un acorde** (slice de acordes) | Todas sus notas / La mayoría, incluida la fundamental / Exigencia que sube con el grado | La mayoría de sus notas, incluida la fundamental, más exigente en grados altos | ✅ **La mayoría de sus notas, con la fundamental siempre**; todas en grados altos. Con MIDI (piano), todas desde el principio |
| L13 | **Grado de una canción importada** | Automático / Lo eliges tú / Propuesta automática que puedes corregir | Propuesta automática según tempo, ritmos, extensión y técnica, que puedes corregir | ✅ **Propuesta automática de grado y curso que puedes corregir.** Criterios por instrumento en `business-logic.md` |
| L14 | **Versiones simplificadas y ejercicios de las importadas** | Automáticas / Hechas a mano / Automáticas y editables | Automáticas (menos notas, ritmos más simples, tempo bajo) y revisables por ti antes de usarlas | ✅ **Automáticas y revisables:** las genera la app y tú las ves, descartas o retocas antes de usarlas. Reglas de simplificación en `business-logic.md` |

## 8. Criterio de aceptación

- Las dudas L1–L14 están resueltas, o marcadas para decidir en su slice, y anotadas aquí y en `docs/context.md`.
- `docs/business-logic.md` y su HTML están escritos y aprobados, con cada regla identificada.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
