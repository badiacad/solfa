# Spec: Piano en Solfa

| Campo | Valor |
|---|---|
| Feature | Piano: primer slice del piano (vista sobre las teclas, entrada y grado 1) |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-12-02): dudas PN1–PN6 resueltas · rev. 1 (2026-12-02): el slice se llama P1, sin renumerar |
| Rama | `feat/P1-piano` (se crea desde `main` cuando V1 esté fusionada, PN6) |
| Depende de | V1 (base técnica, escucha y vista de juego); `docs/business-logic.md`, `docs/domain-model.md`, `docs/ui.md` y `docs/tech-stack.md` (aprobados) |
| Fecha | 2026-12-01 |

## 1. Contexto

El usuario pide **adelantar el piano** (2026-12-01), dejando la voz para más adelante. Hoy el piano es una **fase posterior al MVP** (R1, `roadmap.md` §4: "Vista sobre las teclas, MIDI en Android y Windows, micrófono en iOS; grado 1"). Adelantarlo cambia el orden aprobado (R2), así que se empieza por esta spec (puerta 1).

Lo que ya está decidido y condiciona el piano:

| Ya decidido | Sale de |
|---|---|
| Instrumentos: guitarra, bajo, piano y voz; el piano es `pno` en datos y ajustes | D1, `domain-model.md` §2 |
| MIDI con la Web MIDI API, sin librería, en Android y Windows; en iOS no hay MIDI y el piano va por micrófono | D6, `tech-stack.md` §3 |
| Tono: nota correcta redondeando al semitono; la afinación no penaliza; octava exacta | L1, L2, R-NOTA-1, R-NOTA-2 |
| Con teclado MIDI no hay detección: la nota recibida es la que cuenta | R-NOTA-4 |
| Puntuación de actuación: 60 % notas y 40 % ritmo (piano igual que guitarra) | L6, `business-logic.md` §7 |
| Acordes con MIDI: todas sus notas desde el principio | R-ACORDE-3 |
| La lista de notas ya admite `mano` (izquierda o derecha) para piano | `domain-model.md` §3 |
| Itinerario de exámenes graduados: enfoque clásico en piano | P2 |
| Claude redacta el temario en borrador y el usuario lo aprueba | R6 |
| Cada pantalla nueva tiene su maqueta aprobada antes de programarla; la vista de piano se diseña en su slice | D11, `ui.md` §4 |
| En Ajustes, el piano sale apagado ("Llega más adelante") | U11, V1.30 |

Lo que ya existe en V1 y el piano puede reutilizar: captura del micrófono, escucha (ataque + altura estable), motores de práctica y actuación, puntuación, progreso, temario, lección y resultado.

## 2. Objetivo

Que el usuario pueda **elegir piano** y tocar en él las **primeras lecciones del grado 1**, en práctica y actuación, viendo las notas sobre un teclado, con la misma experiencia de punta a punta que la guitarra en V1.

Criterio: con esta spec aprobada se puede escribir el prompt de feature (puerta 2) y el troceado (puerta 3) sin decidir nada de alcance por el camino.

## 3. Alcance (a confirmar con las dudas)

- Piano elegible en el primer uso y en Ajustes.
- Vista de juego de piano: **notas que bajan en vertical hacia un teclado** (PN4), con su maqueta aprobada antes de programarla.
- Entrada por **micrófono** (PN2), reutilizando la escucha de V1; vale también en el iPhone.
- Contenido del grado 1 de piano: lecciones de **mano derecha y de mano izquierda por separado**, con notas sueltas (PN3), redactadas por Claude y aprobadas por el usuario. Cada ejercicio marca su mano (`mano` en la lista de notas).
- Temario, lección, práctica, actuación, resultado y progreso del piano, reutilizando los de V1.
- La calibración del retardo de V1 sirve también para el piano; con piano no aparece el afinador (PN5).

## 4. No alcance

- Voz (aplazada a petición del usuario).
- Acordes por micrófono y grados 2–8 de piano.
- Importador de canciones.
- Partitura con alphaTab (V4) salvo que se decida otra cosa.

## 5. Ficheros (previsión)

- `src/contenido/catalogoActual.ts` (instrumentos disponibles), `src/features/primer-uso/`, `src/features/ajustes/`.
- `src/juego/pista/` (vista de piano nueva) y, si hay MIDI, `src/midi/`.
- `content/pno/g1/` (lecciones y textos en es, ca y en).
- `docs/roadmap.md` (nuevo slice y su troceado), `docs/ui.md` (vista de piano), `docs/context.md`.

## 6. Riesgos

- **Piano por micrófono:** el piano tiene ataques fuertes y armónicos ricos (inarmonicidad); `pitchy` y aubio se midieron con guitarra. Las notas graves (por debajo de 35 Hz, `HZ_MINIMO`) no se detectan; la mano izquierda del grado 1 (alrededor de Do3, ~130 Hz) queda por encima, pero las notas graves del piano son las más difíciles de detectar y hay que medirlas.
- **Notas que siguen sonando con el pedal o al mantener la tecla:** el mismo problema que V1.31 (repeticiones); la regla de subida de volumen ayuda, pero hay que medirla con piano.
- **Sin teclado MIDI** (PN2): la vía MIDI queda para un slice posterior y no se puede probar todavía.
- **V1 aún no está fusionada en `main`:** el piano depende de su código (PN6).

## 7. Slices (borrador, a confirmar con las dudas)

| Slice | Contenido |
|---|---|
| P1 | Piano por micrófono: notas sueltas de mano derecha y de mano izquierda por separado, primeras lecciones del grado 1, práctica y actuación, vista de notas que bajan al teclado. Va justo detrás de V1; los slices de guitarra V2–V5 conservan su nombre y van detrás (rev. 1, por tu decisión: renumerar tocaba 46 referencias) |

El troceado se hace en la puerta 3, cuando esta spec esté aprobada.

## 8. Dudas (se preguntan de una en una)

| ID | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| PN1 | **Orden en el roadmap** | Siguiente slice tras cerrar V1 (cambia R1 y R2) / Tras V2 (grado 1 de guitarra completo) / Tras el MVP, como estaba | Siguiente slice tras cerrar V1: es lo que pides y reutiliza casi todo V1 | ✅ **Tras cerrar V1** (2026-12-02): V2–V5 de guitarra van detrás |
| PN2 | **Entrada del primer slice de piano** | Micrófono (como la guitarra; vale en iOS) / Teclado MIDI (Android y Windows; preciso, sin detección) / Los dos | Depende de si tienes teclado MIDI: con él, MIDI primero (más fiable) y micrófono después; sin él, micrófono | ✅ **Micrófono** (2026-12-02): no tienes teclado MIDI; MIDI llega en un slice posterior |
| PN3 | **Alcance musical** | Notas sueltas de la mano derecha, lecciones 1–3 del grado 1 (como V1) / Las dos manos por separado / Las dos manos a la vez | Mano derecha, notas sueltas, lecciones 1–3: el mínimo de punta a punta | ✅ **Las dos manos por separado** (2026-12-02): lecciones de mano derecha y de mano izquierda, nunca a la vez; notas sueltas |
| PN4 | **Vista de juego** | Notas que bajan en vertical sobre un teclado / Horizontal, como la guitarra, con un teclado de lado / Pentagrama en movimiento | Notas que bajan sobre un teclado: se ve qué tecla tocar; con maqueta antes de programar | ✅ **Notas que bajan al teclado** (2026-12-02): teclado abajo, las notas caen hacia su tecla, que se ilumina al tocarla; cada mano con su color. Maqueta antes de programar |
| PN5 | **Calibración y afinador en piano** | Calibración igual que en guitarra y sin afinador (el piano no se afina) / Sin calibración con MIDI | Sin afinador; calibración solo por micrófono (con MIDI el retardo es mínimo) | ✅ **Calibrar sí, afinador no** (2026-12-02): se reutiliza la calibración de V1 (es del dispositivo y el micrófono); con piano no sale el afinador |
| PN6 | **Rama de partida** | Desde la rama de V1 (aún sin fusionar) / Esperar a fusionar V1 en `main` | Esperar a fusionar V1: la rama sale de `main` limpia; mientras, spec, maqueta y contenido | ✅ **Esperar a fusionar V1** (2026-12-02): la rama sale de `main` tras cerrar V1; mientras, maqueta de la vista y contenido de las lecciones |

## 9. Criterio de aceptación de la spec

- Dudas PN1–PN6 resueltas y anotadas aquí y en `context.md`.
- `roadmap.md` con el slice del piano en su sitio (revisión con su aprobación) y R1/R2 actualizadas.
- Spec en APROBADO.
