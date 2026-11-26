# Spec: Interfaz y sistema de diseño de Solfa

| Campo | Valor |
|---|---|
| Feature | Definir la interfaz y el sistema de diseño |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-26): dudas U1–U10 resueltas, maquetas del primer slice aprobadas y documento final `docs/ui.md` aprobado |
| Rama | `docs/spec-ui` (se crea tras aprobar) |
| Depende de | Spec del producto, `docs/tech-stack.md`, `docs/business-logic.md` y `docs/domain-model.md` (aprobados) |
| Fecha | 2026-11-26 |

## 1. Contexto

Pediste un diseño **bonito y profesional, nada cutre**, "como para una academia de música prestigiosa". Quedó escrito así en D11:

- antes de programar cada pantalla hay una maqueta de alta fidelidad que tienes que aprobar;
- primero se define un sistema de diseño, y todo lo sigue;
- cada slice se revisa también por su aspecto, en el móvil y en el PC.

Lo que ya está decidido y condiciona la interfaz:

| Ya decidido | Sale de |
|---|---|
| Aspecto propio, distinto del de Yousician | D2 |
| Tailwind CSS + shadcn/ui (Radix) con un sistema de diseño propio | S13 |
| La vista de juego se dibuja con PixiJS, y la partitura con alphaTab, con los mismos colores y tipografía | S2, S3 |
| Android, iOS y Windows; app instalable y sin conexión | D6 |
| Español, catalán e inglés | P4 |
| Al arrancar se elige el itinerario: exámenes graduados o conservatorio | P2 |
| Resultados de cada nota: acierto, nota u octava equivocada, adelantada, atrasada, no tocada y desafinada | `business-logic.md` §2 |
| Modo práctica sin nota y modo actuación con puntuación de 0 a 100, desglose y 3 estrellas | R-PRAC, R-PUNT, R-EST |

## 2. Objetivo

Dejar escrito en `docs/ui.md`:

- el **sistema de diseño**: colores, tipografía, espaciados, componentes, iconos y animaciones;
- el **inventario de pantallas**, con lo que contiene cada una;
- la **navegación**;
- las **maquetas aprobadas de las pantallas del primer slice**.

Criterio: con `ui.md` aprobado, cada pantalla del primer slice se puede programar copiando su maqueta, sin decidir nada visual por el camino.

## 3. Alcance

- **Dirección visual:** la personalidad de la app.
- **Sistema de diseño:**
  - colores (tokens), tema claro y oscuro, y colores de los resultados;
  - tipografía;
  - espaciados, radios y sombras;
  - iconos;
  - componentes base (shadcn/ui adaptados);
  - animaciones y respuesta al tocar.
- **Vista de juego:** cómo se ve para cada instrumento (cuerdas y trastes, teclas, altura de la voz) y cómo se señala cada resultado.
- **Inventario de pantallas** (borrador en §7), con su contenido y sus estados: vacío, cargando, sin conexión y error.
- **Navegación** en el móvil y en el PC.
- **Primer uso:** idioma, instrumento, itinerario, objetivo diario y calibración.
- **Accesibilidad:** contraste, tamaños, uso con teclado y no depender solo del color.
- **Textos:** tono de los mensajes en los tres idiomas.
- **Maquetas** de las pantallas del primer slice. Las de los demás slices se aprueban en su slice, antes de programarlas (D11).

## 4. No alcance

- El contenido del temario: los textos de cada lección.
- El código de los componentes, que va en los slices.
- Las reglas de evaluación (están en `business-logic.md`).
- Las maquetas de las pantallas de slices posteriores, que se hacen en su slice.

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/interfaz.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/ui.md` y `.html` | Documento final, cuando estén resueltas las dudas |
| Maquetas | Dónde se guardan se decide en la duda U9 |
| `docs/context.md` | Se actualiza con cada duda resuelta |

## 6. Riesgos

- **Que el resultado no esté a la altura:** se mitiga eligiendo la dirección visual sobre maquetas reales, no sobre palabras (U1), y revisando cada slice también por su aspecto.
- **Diferencias entre las maquetas y la app:** se mitigan haciendo las maquetas con los mismos tokens y componentes que usará el código (U9).
- **Pantallas pequeñas:** la vista de juego necesita espacio para leer las notas con antelación (U5).
- **Rendimiento en móviles modestos:** las animaciones y los efectos de la vista de juego se miden a 60 fotogramas por segundo en tu Android.
- **Tres idiomas:** los textos en catalán e inglés pueden ser más largos que en español. Los componentes deben aguantarlo sin romperse.

## 7. Inventario de pantallas (borrador)

| # | Pantalla | Contenido principal | Slice |
|---|---|---|---|
| P1 | Primer uso | Idioma, instrumento, itinerario y objetivo diario (U10) | Primero |
| P2 | Calibración | Clics, tus palmadas o notas, y el resultado (`R-CAL`) | Primero |
| P3 | Afinador | Nota detectada, desviación en cents y cuerdas del instrumento | Primero |
| P4 | Inicio | Qué toca hoy, racha, objetivo diario y acceso al temario | Primero |
| P5 | Temario | Grados o cursos, lecciones y su estado (bloqueada, abierta o superada) | Primero, en mínimo |
| P6 | Lección | Explicación corta, ejercicios y objetivo en estrellas | Primero |
| P7 | Vista de juego | Notas que avanzan, línea de toque, resultado al momento, tempo y modo | Primero (guitarra) |
| P8 | Resultado | Actuación: puntuación, desglose y estrellas. Práctica: resumen sin nota | Primero |
| P9 | Partitura y tablatura | alphaTab, con letra y seguimiento | Posterior |
| P10 | Repertorio | Obras por grado e instrumento, con su licencia | Posterior |
| P11 | Importador | Elegir el archivo, análisis, grado propuesto y revisión de versiones | Posterior |
| P12 | Metrónomo | Tempo, compás y acentos | Posterior |
| P13 | Estadísticas | Tiempo, racha, puntuaciones y puntos débiles | Posterior |
| P14 | Ajustes | Itinerario, objetivo diario, idioma, calibración, descargas, exportar e importar, y cuenta | Primero, en mínimo |

## 8. Dudas (se preguntan de una en una)

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| U1 | **Cómo elegimos la dirección visual** | Por palabras (describir el estilo) / Sobre 3 maquetas de direcciones distintas (por ejemplo, "conservatorio clásico", "estudio moderno" y "sobrio editorial"), con la misma pantalla de inicio y la misma vista de juego / Partir de una referencia que tú elijas | Sobre 3 maquetas reales de direcciones distintas: se elige viéndolas en tu móvil y en el PC, y luego se pule la elegida | ✅ **Sobre 3 maquetas reales** de direcciones distintas (conservatorio clásico, estudio moderno y sobrio editorial), con la pantalla de inicio y la vista de juego de guitarra. Se eligen en el móvil y en el PC, y luego se pule la elegida, que puede mezclar cosas de varias. Se hacen cuando estén resueltas U2, U5 y U6, que las condicionan. **Elegida (2026-11-26): conservatorio clásico** (marfil, granate y dorado discreto; títulos con serifa; tema claro como natural) |
| U2 | **Tema claro y oscuro** | Solo claro / Solo oscuro / Los dos, siguiendo el del dispositivo y con opción de fijarlo | Los dos, siguiendo el dispositivo; la vista de juego se diseña para leerse bien en ambos | ✅ **Los dos**, siguiendo el del dispositivo, con opción de fijar uno en ajustes. Cada pantalla se revisa en los dos temas |
| U3 | **Tipografía** | Fuentes del sistema / Dos fuentes libres (licencia OFL) incluidas en la app, una para títulos y otra para la interfaz y los números | Dos fuentes libres incluidas en la app: aspecto cuidado e igual en los tres dispositivos, y funcionan sin conexión. Cuáles, se decide con las maquetas de U1 | ✅ **EB Garamond** (títulos) **y Source Sans 3** (interfaz y números), licencia OFL, incluidas en la app |
| U4 | **Navegación** | Barra inferior en el móvil y lateral en el PC, con las mismas secciones / Menú hamburguesa / Solo una pantalla de inicio con tarjetas | Barra inferior en el móvil y lateral en el PC, con cinco secciones: Inicio, Temario, Repertorio, Herramientas y Progreso; Ajustes, desde el perfil | ✅ **Barra inferior en el móvil y lateral en el PC** con Inicio, Temario, Repertorio, Herramientas y Progreso; Ajustes desde el perfil; el importador dentro de Repertorio. La barra se oculta en la vista de juego |
| U5 | **Orientación de la vista de juego en el móvil** | Solo horizontal / Horizontal y vertical / Solo vertical | Horizontal en la vista de juego, que da más espacio para leer las notas con antelación; el resto de pantallas en las dos orientaciones | ✅ **Horizontal en la vista de juego** del móvil, con aviso para girarlo; el resto de pantallas (afinador y calibración incluidos) en las dos orientaciones. En PC y tablet, sin restricción |
| U6 | **Vista de juego de guitarra y bajo** | 2D horizontal sobre las cuerdas (las notas, con su número de traste, avanzan hacia la línea de toque) / Pista en perspectiva 3D / Notas que caen en vertical | 2D horizontal sobre las cuerdas: es la que mejor se lee y la más cercana a la tablatura que aprenderás a leer; con estilo propio, validado en maqueta | ✅ **2D horizontal sobre las cuerdas:** cada nota, con su número de traste, avanza sobre su cuerda hacia la línea de toque. Estilo propio según la dirección de U1. Piano (teclas) y voz (curva de altura) se diseñan en sus slices |
| U7 | **Accesibilidad** | Lo básico / Nivel AA de WCAG: contraste, tamaños, teclado y resultados que no dependen solo del color / Más allá de AA | Nivel AA, y cada resultado lleva también forma o icono, no solo color (por ejemplo, para quien no distingue rojo y verde) | ✅ **Nivel AA de WCAG:** contraste en todos los textos, botones de 44 px o más, uso completo con teclado y cada resultado con icono o forma además del color |
| U8 | **Animaciones** | Mínimas / Sobrias y con significado (aparecer, acertar, subir de nivel), respetando "reducir movimiento" / Muy vistosas | Sobrias y con significado, a 60 fps, y desactivables con el ajuste "reducir movimiento" del dispositivo | ✅ **Sobrias y con significado:** acierto que se ilumina un instante, entradas suaves y una pequeña celebración al subir de nivel; 150–250 ms (valor inicial), 60 fps y sin animación con "reducir movimiento" |
| U9 | **Cómo y dónde se hacen las maquetas** | HTML con Tailwind y los mismos tokens que el código, guardadas en `design/` del repositorio / Figma / Imágenes generadas | HTML con Tailwind y los mismos tokens, en `design/mockups/`: se abren en tu móvil y en el PC tal cual se verán, y los tokens pasan directamente al código | ✅ **Lienzo privado de claude.ai para revisar y aprobar; al aprobar, copia en `design/mockups/` del repositorio** y tokens (colores, tipografía y espaciados) en un fichero que usa el código. Las direcciones de prueba no se suben |
| U10 | **Orden del primer uso** | Idioma → instrumento → itinerario → objetivo diario, y la calibración al ir a tocar por primera vez / Todo en una sola pantalla / Saltarlo y configurarlo en ajustes | Idioma (detectado y cambiable), instrumento, itinerario y objetivo diario, en pasos cortos; la calibración justo antes de tocar por primera vez (`R-CAL-1`) | ✅ **Pasos cortos:** idioma (detectado y cambiable) → instrumento → itinerario → objetivo diario, una pregunta por pantalla; la calibración justo antes de tocar por primera vez. Todo cambiable después en ajustes |

## 9. Criterio de aceptación

- Las dudas U1–U10 están resueltas y anotadas aquí y en `docs/context.md`.
- Las maquetas de las pantallas del primer slice (P1–P8 y P14 en mínimo) están aprobadas en tu móvil y en el PC.
- `docs/ui.md` y su HTML están escritos y aprobados: sistema de diseño, inventario de pantallas, navegación y enlace a las maquetas aprobadas.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
