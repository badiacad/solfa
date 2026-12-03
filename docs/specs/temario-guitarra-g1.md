# Spec: Temario del grado 1 de guitarra (V2)

| Campo | Valor |
|---|---|
| Feature | V2 · Grado 1 de guitarra completo: lecciones 4 a 12 |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-12-03): propuesta de Claude (R6), aprobada por el usuario tras probar V2 en el móvil |
| Rama | `feat/V2-grado1-guitarra` |
| Depende de | V1 (lecciones 1–3 aprobadas el 2026-11-28); D3, P2, R4, R6; `business-logic.md` (R-PROG) |
| Fecha | 2026-12-03 |

## 1. Contexto

V1 trae las 3 primeras lecciones del grado 1 (`content/gtr/g1/paquete.ts`). V2 completa el grado con contenido propio (D3), en el estilo de los exámenes graduados de guitarra moderna (P2), redactado por Claude y aprobado por ti (R6). La app aún no admite **silencios** ni notas que duren menos de una negra con fiabilidad (la escucha espera 0,4 s entre notas, `escucha.ts`), así que este grado usa redondas, blancas con puntillo, blancas y negras, sin silencios ni corcheas.

## 2. Objetivo

Que el grado 1 lleve de cero a leer y tocar melodías sencillas con las **seis cuerdas en primera posición**, en 4/4 y 3/4, con 12 lecciones de 3 ejercicios cada una.

## 3. Lecciones

Ya aprobadas (V1): 1 · La guitarra y la postura (Mi al aire); 2 · Las cuerdas al aire (Mi, Si, Sol); 3 · Mi, Fa y Sol en la 1.ª cuerda.

| # | Título | Notas nuevas (cuerda, traste) | Ritmo | Ejercicios (ppm) |
|---|---|---|---|---|
| 4 | Si, Do y Re en la 2.ª cuerda | Si (2, 0), Do (2, 1), Re (2, 3) | blancas y negras, 4/4 | las tres notas despacio (60); Si-Do-Re y vuelta (66); en negras (72) |
| 5 | La redonda y las dos primeras cuerdas | — | redonda (4 pulsos) | Mi y Si en redondas (60); melodía con Mi, Fa, Sol, Si, Do y Re (66); la misma en negras y blancas (72) |
| 6 | Sol y La en la 3.ª cuerda | Sol (3, 0), La (3, 2) | blancas y negras | Sol y La alternando (60); Sol-La-Si (66); de la 3.ª a la 1.ª cuerda (72) |
| 7 | Melodías en las tres cuerdas agudas | — | negras y blancas | escala Sol-La-Si-Do-Re-Mi-Fa-Sol subiendo (60); bajando (60); melodía corta (72) |
| 8 | El compás de 3/4 | — | 3/4, blanca con puntillo (3 pulsos) | Mi en blancas con puntillo (60); vals con Mi, Sol y Si (66); vals con las tres cuerdas (72) |
| 9 | Re, Mi y Fa en la 4.ª cuerda | Re (4, 0), Mi (4, 2), Fa (4, 3) | blancas y negras, 4/4 | las tres notas despacio (60); Re-Mi-Fa y vuelta (66); de la 4.ª a la 3.ª cuerda (72) |
| 10 | La, Si y Do en la 5.ª cuerda | La (5, 0), Si (5, 2), Do (5, 3) | blancas y negras | las tres notas despacio (60); La-Si-Do y vuelta (66); de la 5.ª a la 4.ª cuerda (72) |
| 11 | Mi, Fa y Sol en la 6.ª cuerda | Mi (6, 0), Fa (6, 1), Sol (6, 3) | blancas y negras | las tres notas despacio (60); Mi-Fa-Sol y vuelta (66); de la 6.ª a la 5.ª cuerda (72) |
| 12 | La escala de Do mayor | Do (5, 3) a Do (2, 1) | negras y blancas, 4/4 y 3/4 (blanca con puntillo al final) | escala subiendo y bajando (60); melodía en 4/4 (66); melodía en 3/4 (72) |

- **Objetivo de cada lección:** ★★ (R-PROG-2), igual que en V1.
- **Textos:** título, explicación corta (dedos y trastes, como en V1) y nombre de cada ejercicio, en español; se traducen a catalán e inglés al cerrar cada lección (R4).
- **Prueba de nivel del grado 1** (R-PROG-3): los últimos ejercicios de las lecciones 3, 7, 8 y 12 (1.ª cuerda; tres cuerdas agudas; 3/4; escala completa). Con ★★ o más en todos se dan por superadas todas las lecciones del grado.

## 4. No alcance

Silencios, corcheas, acordes, púa alternada, lectura de partitura (V4), repertorio (V4), grado 2.

## 5. Dudas

| ID | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| V2-D1 | **Prueba de nivel:** R-PROG-3 la define por grado (supera todas sus lecciones), pero la prueba del slice dice «para saltar una lección» | Por grado, como R-PROG-3 / Por lección / Las dos | Por grado, como está aprobado: es lo que piden los exámenes graduados y no cambia reglas; se corrige la frase de la prueba del slice | ✅ **Por grado** (2026-12-03, decidido por Claude con tu autorización de avanzar; lo puedes vetar) |
| V2-D2 | **Silencios y corcheas** en el grado 1 | Sin ellos en V2 / Añadirlos (generador con silencios y escucha más rápida) | Sin ellos en V2: no tocan la escucha ni el generador; se añaden en el grado 2 | ✅ **Sin ellos** (2026-12-03, decidido por Claude; lo puedes vetar) |

## 6. Criterio de aceptación

- Apruebas esta lista de lecciones (o la cambias) antes de cerrar V2.
- Cada lección queda en `content/gtr/g1/` con sus 3 ejercicios y sus textos en es, ca y en.
