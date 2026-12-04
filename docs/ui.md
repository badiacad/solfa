# Interfaz y sistema de diseño de Solfa

| Campo | Valor |
|---|---|
| Documento | Interfaz y sistema de diseño (documento final) |
| Estado | APROBADO (2026-11-26) |
| Rama | `docs/spec-ui` (se crea al subirlo) |
| Depende de | `docs/specs/interfaz.md` (aprobada), `docs/business-logic.md`, `docs/tech-stack.md` |
| Fecha | 2026-11-26 |

Este documento resume lo decidido en la spec `docs/specs/interfaz.md` (dudas U1–U10) y en las maquetas aprobadas. **Regla:** cada pantalla del primer slice se programa copiando su maqueta, sin decidir nada visual por el camino. Si algo no está aquí ni en la maqueta, se pregunta.

## 1. Fuentes de verdad

| Qué | Dónde | Uso |
|---|---|---|
| Tokens (colores, tipografía, espaciados, radios, movimiento) | `design/tokens.json` | El código los lleva a Tailwind; no se escriben colores ni tamaños sueltos |
| Sistema de diseño | `design/mockups/sistema-diseno/` | Colores, tipografía y componentes en claro y oscuro |
| Maquetas del primer slice | `design/mockups/primer-slice/` | 14 pantallas de móvil y 2 de PC (§6) |
| Lienzos de revisión | Lienzos privados de claude.ai | Solo para revisar; la copia que vale es la del repositorio (U9) |

## 2. Dirección visual

**Conservatorio clásico** (U1): fondo marfil, acento granate y dorado discreto; títulos con serifa; el tema claro es el natural. La sensación buscada es la de una academia de música seria y cuidada, nada de colores chillones ni efectos de videojuego (D2, D11).

## 3. Sistema de diseño

### 3.1 Colores

Hay **tema claro y oscuro**, que siguen al dispositivo y se pueden fijar en Ajustes (U2). Todos los textos cumplen contraste AA sobre su fondo (U7).

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `fondo` | #F6F1E7 | #1A1613 | Fondo de pantalla |
| `superficie` | #FFFDF8 | #241E1A | Tarjetas, barras, botones secundarios |
| `borde` / `bordeFuerte` | #E4D9C6 / #DCCFB8 | #3D342C / #4A3F36 | Separadores y contornos |
| `texto` / `textoSuave` / `textoInactivo` | #2B2420 / #5E544C / #6F655C | #F1E9DC / #BDB1A2 / #A89C8E | Texto principal, secundario e inactivo |
| `acento` | #7A1F2B | #B8434F | Botón principal, nota activa, selección |
| `acentoTexto` | #7A1F2B | #E08A93 | Enlaces y texto en acento |
| `acentoSuave` | #F1E3D6 | #3A2326 | Fondo de elementos seleccionados e iconos |
| `dorado` / `doradoTexto` | #B08D57 / #7D5F2E | #D9B77E / #D9B77E | Estrellas, línea de toque, etiquetas |
| `estrellaVacia` | #B9A78A | #6B5E52 | Estrellas sin conseguir |
| `notaPasada` | #C9B3A0 | #4A3F36 | Notas ya tocadas en la vista de juego |
| `correcto` | #2F6B8F | #6FB3D9 | Acierto (azul, no verde: se distingue del aviso sin depender del rojo y verde) |
| `aviso` | #A35A17 | #E39A55 | Fallos: adelantada, atrasada, equivocada |

### 3.2 Tipografía

Dos fuentes libres (OFL) **incluidas en la app**, que funcionan sin conexión (U3): **EB Garamond** para títulos y citas, y **Source Sans 3** para la interfaz y los números. Las cifras usan `tabular-nums`.

| Estilo | Fuente | Tamaño (px) | Peso |
|---|---|---|---|
| portada | EB Garamond | 34 (40 en PC) | 500 |
| titulo1 | EB Garamond | 26 | 500 |
| titulo2 | EB Garamond | 20 | 500 |
| cita | EB Garamond cursiva | 17 | 400 |
| cuerpo | Source Sans 3 | 16 | 400 |
| boton | Source Sans 3 | 16 | 600 |
| secundario | Source Sans 3 | 14 | 400 |
| etiqueta | Source Sans 3, mayúsculas, espaciado 0,14em | 12 | 600 |

### 3.3 Espacios, radios y sombras

- **Escala de espacios:** 4, 8, 12, 16, 20, 24, 32 y 48 px.
- **Margen lateral:** 24 px en el móvil y 48 px en el PC.
- **Radios:** 10 px en botones, 14 px en tarjetas y redondo en botones de icono y notas.
- **Sin sombras:** la profundidad se da con bordes y superficies.
- **Zona táctil mínima:** 44 px (U7).

### 3.4 Componentes base

Son los de shadcn/ui (Radix) adaptados a los tokens (S13). Los que salen en las maquetas:

| Componente | Cómo es |
|---|---|
| Botón principal | Fondo `acento`, texto `sobreAcento`, 50–52 px de alto en móvil |
| Botón secundario | Contorno `acento` de 1 px, texto `acento` |
| Botón de icono | Redondo de 44 px, `superficie` y `bordeFuerte` |
| Selector segmentado | Práctica / Actuación, Auto / Claro / Oscuro; la opción activa en `acento` |
| Tarjeta | `superficie`, borde `borde`, radio 14 |
| Fila de lista | 56 px, texto a la izquierda y valor con flecha a la derecha |
| Barra de progreso | 6 px, fondo `borde`, relleno `acento` |
| Estrellas | Tres; llenas en `dorado`, vacías con contorno `estrellaVacia` |
| Etiqueta de sección | Estilo `etiqueta` en `doradoTexto` |

### 3.5 Iconos

Iconos de trazo (1,6–2 px), estilo lineal y redondeado, a 16–22 px. Siempre van con `aria-hidden` y el texto o `aria-label` del control lleva el significado.

### 3.6 Animaciones

Sobrias y con significado (U8): acierto que se ilumina un instante, entradas suaves y una pequeña celebración al subir de nivel.

- Duraciones: 150 ms (rápida), 200 ms (normal) y 250 ms (lenta), con la curva `cubic-bezier(0.2, 0, 0, 1)`.
- 60 fps en la vista de juego, medidos en el Android del usuario.
- Con "reducir movimiento" activado en el dispositivo, no hay animación.

## 4. Vista de juego (guitarra)

**2D horizontal sobre las cuerdas** (U6). Cada nota, con su número de traste, avanza sobre su cuerda hacia la **línea de toque**, dorada. En el móvil se usa **solo en horizontal** y, si el móvil está en vertical, se pide girarlo (U5). Se dibuja con PixiJS (S2).

- **Cuerdas:** de arriba abajo e, B, G, D, A y E, con el grosor creciente.
- **Notas:** círculos en `acento` con el número de traste; la que se espera, más grande y con anillo dorado; las ya tocadas, en `notaPasada`.
- **Compases:** líneas verticales finas con su número.
- **Práctica** (R-PRAC): la pista se para en la nota hasta que suena; tarjeta "Te espero" con la nota, la cuerda y el traste, y qué ha sonado si no es la correcta; tempo − / + en porcentaje; bucle de compases; sin puntuación.
- **Actuación** (R-PUNT): la pista no se para; cada nota muestra su resultado; barra de progreso por compases y leyenda.
- **En PC:** la pista ocupa la izquierda y un panel a la derecha reúne "Te espero", el tempo, el bucle y el progreso. Debajo de la pista hay una **tira de partitura** sincronizada (alphaTab, S3). Hay **atajos de teclado**: espacio (pausa), − / + (tempo), L (bucle) y Esc (salir).

### 4.1 Cómo se señala cada resultado

Cada resultado lleva **color e icono**, nunca solo color (U7).

| Resultado | Color | Icono |
|---|---|---|
| A tiempo (acierto) | `correcto` | Marca de verificación |
| Adelantada | `aviso` | Flecha a la izquierda |
| Atrasada | `aviso` | Flecha a la derecha |
| Nota u octava equivocada | `aviso` | Aspa |
| No tocada | `textoInactivo` | Círculo discontinuo |
| Desafinada | — | Se diseña en el slice de voz, que es donde se usa |

Piano (teclas) y voz (curva de altura) se diseñan en sus slices.

## 5. Navegación

- **Secciones** (U4): Inicio, Temario, Repertorio, Herramientas y Progreso.
- **En el móvil:** barra inferior de 76 px con icono y texto; la sección activa en `acento`.
- **En el PC:** menú lateral de 256 px con el logotipo arriba y "Perfil y ajustes" abajo; el contenido usa dos columnas.
- **Ajustes:** desde el perfil (botón redondo arriba a la derecha en el móvil).
- **El importador** va dentro de Repertorio.
- **En la vista de juego** no hay barra ni menú: solo la flecha para salir.
- **Orientación:** todas las pantallas admiten las dos orientaciones salvo la vista de juego en el móvil (U5).

### 5.1 Flujo del primer slice

1. **Primer uso** (U10), una pregunta por pantalla: idioma → instrumento → itinerario → objetivo diario.
2. **Inicio**, con la lección en curso y "Continuar".
3. **Lección** → ejercicio → **calibración** la primera vez que se va a tocar (R-CAL-1) → **vista de juego**.
4. **Resultado** (actuación) o **resumen** (práctica) → siguiente ejercicio, repetir o volver a la lección.

Todo lo del primer uso se puede cambiar después en Ajustes.

## 6. Inventario de pantallas

Las maquetas tienen estos tamaños: móvil vertical 390×844, vista de juego en el móvil 844×390 y PC 1440×900.

| # | Pantalla | Contenido | Maqueta | Slice |
|---|---|---|---|---|
| P1 | Primer uso | 4 pasos: idioma (detectado), instrumento (los que aún no están, como "Llega más adelante"), itinerario y objetivo diario (15 min recomendado) | `Main`, `Instrumento`, `Itinerario`, `Objetivo` | Primero |
| P2 | Calibración | 8 clics, progreso y la instrucción de tocar con cada clic (R-CAL) | `Calibracion` | Primero |
| P3 | Afinador | Nota grande, escala de −50 a +50 cents, texto ("un poco grave"), modo automático o por cuerda y botones de las 6 cuerdas | `Afinador` | Primero |
| P4 | Inicio | Saludo, itinerario y grado, lección en curso con estrellas y "Continuar", objetivo de hoy, racha y "Para practicar" | `Inicio`, `Inicio-PC` | Primero |
| P5 | Temario | Grados, enlace a la prueba de nivel y lecciones superadas, en curso o bloqueadas | `Temario` | Primero, en mínimo |
| P6 | Lección | Explicación corta, mini tablatura, ejercicios con su estado y objetivo en estrellas | `Leccion` | Primero |
| P7 | Vista de juego | §4; práctica y actuación | `Juego-Practica`, `Juego-Actuacion`, `Juego-PC` | Primero (guitarra) |
| P8 | Resultado | Actuación: estrellas, puntuación de 0 a 100, notas y ritmo con su peso, recuento por resultado y objetivo. Práctica: tiempo, tempo sugerido, compases más fallados y error que más se repite | `Resultado`, `Resumen-Practica` | Primero |
| P9 | Partitura y tablatura | alphaTab, con letra y seguimiento | `Partitura-Movil`, `Partitura-PC` (V4) | V4 |
| P10 | Repertorio | Obras por grado e instrumento, con su licencia | `Main` del lienzo V4 (`design/mockups/v4-repertorio/`) | V4 |
| P11 | Importador | Elegir archivo, análisis, grado propuesto y revisión de versiones | — | Posterior |
| P12 | Metrónomo | Tempo, compás y acentos | — | Posterior |
| P13 | Estadísticas | Tiempo, racha, puntuaciones y puntos débiles | — | Posterior |
| P14 | Ajustes | Itinerario, objetivo, idioma, tema, calibración, contenido descargado y sincronización ("Llega más adelante") | `Ajustes` | Primero, en mínimo |

- **PC:** solo tienen maqueta propia el inicio y la vista de juego. Las demás pantallas de PC siguen ese patrón: menú lateral, margen de 48 px y contenido a dos columnas cuando cabe.
- **Pantallas posteriores:** su maqueta se hace y se aprueba en su slice, antes de programarla (D11).
- **Datos de ejemplo:** los nombres de lecciones y los números de las maquetas son de muestra; el temario real no forma parte de este documento.

### 6.1 Estados comunes

Las maquetas muestran el estado normal. Los demás estados usan los mismos componentes:

| Estado | Cómo se muestra |
|---|---|
| Vacío | Texto en `textoSuave` que explica qué falta y un botón para resolverlo |
| Cargando | Silueta de la tarjeta en `borde`, sin animación con "reducir movimiento" |
| Sin conexión | Todo el contenido incluido funciona; lo que necesita red se muestra en `textoInactivo` con el motivo |
| Error | Mensaje corto en `aviso` con icono, qué ha pasado y qué hacer |
| Micrófono sin permiso | Pantalla que explica para qué se usa y cómo darlo, antes de calibrar o tocar |

## 7. Accesibilidad

Nivel **AA de WCAG** (U7):

- contraste AA en todos los textos, en los dos temas;
- zonas táctiles de 44 px o más;
- uso completo con teclado, con foco visible;
- cada resultado con icono o forma además del color;
- `aria-label` en botones de icono y en las notas de la vista de juego;
- textos que aguantan el catalán y el inglés, más largos, sin romperse.

## 8. Textos y tono

- **Idiomas:** español, catalán e inglés (P4), con i18next (S10). Ningún texto va escrito en el código.
- **Tono:** de profesor cercano y concreto. Dice qué ha pasado y qué hacer ("Ha sonado Fa: sube dos trastes", "Baja al 70 %"), sin exclamaciones ni regañinas.
- **Lo que no existe aún** se muestra como "Llega más adelante", nunca como un botón que no hace nada.

## 9. Pendiente

- Comprobar con una herramienta los contrastes calculados cuando los tokens pasen al código.
- Diseñar el resultado "desafinada" y las vistas de piano y voz en sus slices.
- Maquetas de las pantallas P9–P13 en sus slices.
