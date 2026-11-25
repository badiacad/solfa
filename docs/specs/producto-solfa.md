# Spec: Producto Solfa

| Campo | Valor |
|---|---|
| Feature | Definir el producto Solfa |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-25) |
| Rama | `docs/spec-producto` (se crea tras aprobar) |
| Depende de | Decisiones D1–D9 de `docs/context.md` |
| Fecha | 2026-11-25 |

## 1. Contexto

Solfa es una app para aprender a tocar **guitarra, bajo y piano** y a **cantar**. Debe funcionar como Yousician: escucha lo que tocas, te corrige al momento y te puntúa. Su nivel debe ser el de una herramienta de academia de música, no el de un juego.

Es de **uso personal**: no se publica ni se vende.

Las decisiones que ya condicionan el producto (`docs/context.md`):

| Decisión | Resumen |
|---|---|
| D1 | Instrumentos: guitarra, bajo, piano y voz |
| D2 | Se comporta como Yousician, con un aspecto propio y distinto |
| D3 | Temario propio de 8 grados por instrumento. No se usan lecciones ni contenido de Yousician |
| D4 | Repertorio incluido solo de dominio público o con licencia libre |
| D5 | Importador de Guitar Pro, MusicXML y MIDI; lo importado se trata igual que lo incluido |
| D6 | App web instalable (PWA) para Android, iOS y Windows, que funciona sin conexión |
| D9 | Repositorio privado `badiacad/solfa` |

## 2. Objetivo

Dejar escrito **qué es Solfa y qué hace**, con su alcance, sus límites y sus riesgos. Este documento es la base de los siguientes: lógica de la evaluación, stack, modelo de datos, interfaz y roadmap por fases.

Criterio: con este documento aprobado se puede trocear el producto en fases sin inventar funciones ni decisiones.

## 3. Alcance: qué hace Solfa

### 3.1 Escuchar y evaluar

- **Entrada de audio:** micrófono del dispositivo en los cuatro instrumentos.
- **Entrada MIDI:** teclado MIDI para piano en Android y Windows. En iOS no hay MIDI porque Safari no lo soporta.
- **Qué se detecta:**
  - Nota y afinación (tono).
  - Momento del ataque (ritmo).
  - Acordes, en guitarra y piano.
- **Respuesta al momento** en cada nota: acierto, nota equivocada, adelantada o atrasada, y desafinada (voz).
- **Calibración del retardo** del dispositivo al empezar, para que el ritmo se puntúe bien. Se repite si cambias de micrófono o de auriculares.

### 3.2 Práctica de canciones y ejercicios

- **Vista de juego:** las notas avanzan por la pantalla hacia una línea de toque. Es distinta para cada instrumento:
  - Guitarra y bajo: cuerdas y trastes.
  - Piano: teclas.
  - Voz: altura de la nota en el tiempo.
- **Vista de partitura y tablatura** como alternativa: partitura y tablatura para guitarra y bajo, partitura para piano y melodía para voz.
- **Letra sincronizada** con las notas, como en un karaoke, cuando la canción la trae.
- **Modo práctica:** la canción espera a que toques bien. Se puede bajar el tempo, repetir un fragmento en bucle y practicar por secciones.
- **Modo actuación:** la canción sigue a tempo real y al final da una puntuación con estrellas, desglosada en notas, ritmo y afinación.
- **Acompañamiento:** la canción suena (el resto de instrumentos o una guía), con volumen ajustable y la opción de silenciar tu parte.

### 3.3 Temario (D3, P2)

- **Dos itinerarios a elegir al arrancar la app (P2):**
  - **Exámenes graduados:** 8 grados por instrumento, al estilo ABRSM, Trinity o Rockschool. Enfoque mixto: clásico en piano, moderno en guitarra, bajo y voz.
  - **Conservatorio español:** Enseñanzas Elementales (4 cursos) y Profesionales (6 cursos).
  - En los dos se sigue la estructura y el nivel del marco, pero **todo el contenido es propio**.
- **De principiante absoluto a avanzado**, en los dos itinerarios.
- **Cada grado o curso cubre:**
  - Técnica: escalas, arpegios y ejercicios propios del instrumento.
  - Repertorio graduado.
  - Ejercicios y obras etiquetados con su grado y su curso, para reutilizarlos en los dos itinerarios.
  - Ritmo.
  - Lectura a primera vista.
  - Teoría aplicada.
  - Entrenamiento auditivo: intervalos, acordes y dictados.
- **Voz, además:** respiración, afinación, extensión y vocalizaciones.
- **Lección:** una explicación corta, uno o varios ejercicios evaluados por la app, un objetivo de puntuación y el desbloqueo de la siguiente.
- **Ejercicios generados:** escalas, arpegios, intervalos, ritmos y progresiones de acordes en cualquier tonalidad y tempo, sin límite. Sirven para practicar cada lección todo lo que se quiera.

### 3.4 Repertorio incluido (D4)

- **Fuentes:**
  - Obras de dominio público o con licencia libre: OpenScore, PDMX, Mutopia Project y ediciones de dominio público de IMSLP.
  - Cancioneros tradicionales.
- **Preparación:** cada obra se selecciona, se revisa, se asigna a un grado y se adapta a cada instrumento (tablatura, partitura o melodía).
- **Tamaño (P6):** pocas obras y muy revisadas, unas 8–12 por grado e instrumento. Se revisan a mano la tonalidad, la digitación, la tablatura, el nivel y la licencia. El catálogo crece con cada slice.
- **Registro de licencias:** se guarda la fuente y la licencia de cada obra.

### 3.5 Importador (D5)

- **Formatos:** Guitar Pro (`.gp`, `.gp5`, `.gpx`), MusicXML (`.musicxml`, `.mxl`) y MIDI (`.mid`).
- **Cómo se importa:** arrastrando el archivo a la ventana o eligiéndolo desde el dispositivo.
- **Las canciones importadas se tratan como las incluidas:**
  - Análisis de dificultad y asignación a un grado.
  - Versiones simplificadas por nivel.
  - Ejercicios sacados de los pasajes difíciles.
  - Partitura o tablatura, y letra.
- **Letra:** solo sale si viene en el archivo. Si no viene, el usuario la añade pegando el texto o con un archivo `.lrc`.

### 3.6 Herramientas

- Afinador para los cuatro instrumentos.
- Metrónomo.
- Estadísticas de práctica: tiempo, racha, puntuaciones y puntos débiles.

### 3.7 Plataforma (D6)

- App web instalable (PWA) que funciona sin conexión en Android, iOS y Windows.
- Sin servidor propio. El catálogo y el progreso se guardan en el dispositivo y funcionan sin conexión.
- **El progreso se sincroniza entre dispositivos con Firebase**, en su plan gratuito (P1). Entras con tu cuenta y la app sincroniza cuando hay conexión.
- El catálogo se descarga por partes, no de una vez, por los límites de almacenamiento de iOS.

- **Alojamiento (P5):** Cloudflare Pages, con HTTPS y con Cloudflare Access para que solo entres tú.
- **Idiomas (P4):** español, catalán e inglés, tanto en la interfaz como en el temario. Los textos van separados del código desde el primer slice.

### 3.8 Forma de desarrollo: vertical slices

- **Cada entrega es un vertical slice:** atraviesa todo lo necesario (audio, lógica, pantalla y datos) y termina en algo que puedes **abrir, usar y probar** en tus dispositivos.
- **El primer slice es el mínimo que funciona de punta a punta.** Los siguientes van añadiendo instrumentos, funciones y contenido.
- **Cada slice cierra con instrucciones de prueba:** qué abrir, qué hacer y qué debería verse.
- **Las decisiones se corrigen sobre la marcha**, al probar cada slice, sin esperar al final. Si una prueba cambia algo ya decidido, se actualizan la spec o los documentos afectados antes de seguir.
- **No se construyen capas enteras por separado**, como todo el temario antes de que exista la pantalla de práctica.

## 4. No alcance

- Contenido de Yousician, de cualquier tipo: lecciones, ejercicios, canciones, vídeos, diseño, nombre o código.
- Canciones modernas con derechos incluidas en la app. Esas solo entran por el importador, y las aporta el usuario.
- Vídeos de lecciones.
- Profesores en vivo, aspecto social, rankings online o multijugador.
- Publicación en tiendas de apps y pagos.
- Registro abierto de usuarios: solo entra tu cuenta, que existe únicamente para sincronizar el progreso.
- Instrumentos que no sean guitarra, bajo, piano y voz.
- MIDI en iOS.

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/producto-solfa.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/context.md` | Se actualiza con las dudas resueltas y el estado |
| Documentos siguientes | `business-logic.md`, `tech-stack.md`, `domain-model.md`, `ui.md` y `roadmap.md`. Se crean en tareas propias, cada una con su spec |

## 6. Riesgos

- **Detectar varias notas a la vez es difícil:** acordes de guitarra y piano por micrófono. Puede fallar más que con notas sueltas. Exige probar pronto con audio real y prever que en piano se use MIDI siempre que se pueda.
- **Audio en el navegador, sobre todo en iOS:** más retardo y algunas limitaciones de Safari. La calibración lo mitiga, pero hay que medirlo en tus dispositivos antes de construir encima.
- **Almacenamiento en iOS:** Safari puede borrar datos de webs. Hay que instalarla como PWA y poder exportar el progreso.
- **Calidad y volumen del temario:** dos itinerarios (8 grados y 10 cursos) por cuatro instrumentos es mucho contenido. Además, todo el texto del temario se escribe en tres idiomas (P4). Se mitiga reutilizando ejercicios y obras entre itinerarios, construyéndolos por fases y cerrando cada lección en español antes de traducirla.
- **Firebase gratuito:** el plan gratuito tiene cuotas de lecturas, escrituras y almacenamiento. Para el progreso de una persona sobran, pero no deben subirse allí el catálogo ni los archivos importados, solo el progreso. Además, hay que proteger el acceso con reglas de seguridad que permitan entrar solo a tu cuenta.
- **Cloudflare Access con la PWA instalada:** el control de acceso debe dejar pasar también el modo sin conexión, el *service worker* y las descargas del catálogo. Hay que comprobarlo en el primer slice, en iOS y en Android.
- **Licencias del repertorio:** no todo lo de PDMX o IMSLP es libre. Se filtra por la licencia de cada obra y se guarda en el registro.
- **Tamaño del proyecto:** es un proyecto de muchos meses. Se mitiga con el desarrollo por vertical slices (§3.8).
- **Importador:** los formatos tienen variantes (versiones de Guitar Pro, MusicXML mal formado). Algunos archivos pueden importarse incompletos, y hay que avisarlo.

## 7. Dudas (se preguntan de una en una)

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| P1 | **Progreso en varios dispositivos:** ¿cada dispositivo guarda su progreso o se sincroniza entre los tres? | Solo local, sin servidor / Exportar e importar a mano / Sincronizar con un servicio en la nube | Exportar e importar a mano al principio, sin servidor; sincronizar más adelante si hace falta | ✅ Sincronizar con **Firebase** (plan gratuito); solo el progreso, con tu cuenta y reglas de seguridad |
| P2 | **Marco de referencia del temario:** ¿qué estándar siguen los 8 grados? | Exámenes graduados internacionales (estilo ABRSM, Trinity o Rockschool) / Conservatorio español (Enseñanzas Elementales y Profesionales) / Marco propio | Exámenes graduados de 8 grados, por tener la estructura más parecida a lo pedido | ✅ **Los dos**, a elegir al arrancar: exámenes graduados (8 grados) y conservatorio español (4 + 6 cursos); contenido propio |
| P3 | **Primer slice:** ¿qué instrumento y qué funciones van primero? | Guitarra con notas sueltas / Voz / Piano por MIDI / Las cuatro a la vez, en mínimo | Guitarra con notas sueltas: valida micrófono, tono, ritmo y la vista de juego | ✅ **Guitarra, notas sueltas.** Contenido propuesto: calibración del retardo, afinador, un ejercicio de grado 1 en modo práctica y actuación, y la app instalada en el móvil por HTTPS. El detalle se cierra en el roadmap |
| P4 | **Idioma de la app** | Español / Español y catalán / Otros | Español; con los textos preparados para añadir idiomas | ✅ **Español, catalán e inglés**: interfaz y temario; textos separados del código |
| P5 | **Alojamiento HTTPS** | Cloudflare Pages con acceso restringido / GitHub Pages (desde un repositorio privado exige plan de pago) / Certificado en el PC de casa | Cloudflare Pages con acceso restringido a tu cuenta | ✅ **Cloudflare Pages** con Cloudflare Access: solo entras tú. Firebase queda solo para sincronizar el progreso |
| P6 | **Tamaño del repertorio en la primera versión:** ¿cuántas obras por grado y por instrumento? | Pocas y muy revisadas / Muchas con revisión automática | Pocas y muy revisadas por grado; ampliar después | ✅ **Pocas y muy revisadas**: unas 8–12 obras por grado e instrumento, revisadas a mano; el catálogo crece con cada slice |

Las decisiones de stack (framework web, motor de partituras, detección de tono y de acordes) no van aquí: se deciden en la spec del stack.

## 8. Criterio de aceptación

- Las dudas P1–P6 están resueltas y anotadas aquí y en `docs/context.md`.
- El alcance y el no alcance están aprobados por el usuario.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
