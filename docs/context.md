# Contexto · Solfa

## Objetivo

App para aprender a tocar **guitarra, bajo y piano**, y a **cantar**, que funciona como Yousician: escucha lo que tocas, te corrige y te puntúa. Nivel de herramienta para una academia de música, con un diseño propio.

Es una app de **uso personal**: no se distribuye ni se comercializa.

## Estado

- **Fase:** spec del producto **APROBADA** el 2026-11-25 (`docs/specs/producto-solfa.md`), fusionada en `main` (PR #1, `9d38b7f`). Spec del stack y `docs/tech-stack.md` **APROBADOS** el 2026-11-25, sin subir todavía.
- **Carpeta:** `E:\Repositorio\Musician`, con git (rama `main`) enlazado a `badiacad/solfa`. Primer commit `d569820` en `main`.
- **Dudas del stack:** S1–S13 resueltas el 2026-11-25.
- **`docs/tech-stack.md` y la spec del stack APROBADOS** el 2026-11-25. Las versiones se consultaron en npm ese día.
- **Siguiente paso:** commit y PR en la rama `docs/spec-stack` (con OK). Después, las specs de lógica de negocio, modelo de datos, UI (con maquetas, D11) y roadmap.

## Decisiones

| ID | Decisión | Fecha |
|---|---|---|
| D1 | **Instrumentos:** guitarra, bajo, piano y voz. | 2026-11-25 |
| D2 | **Comportamiento como Yousician**, con aspecto propio y distinto. La app escucha por micrófono o MIDI, las notas avanzan por la pantalla, hay modo práctica (espera, ralentiza, repite) y modo actuación (puntúa, estrellas), y guarda el progreso. Incluye afinador, metrónomo y estadísticas. | 2026-11-25 |
| D3 | **Temario propio de nivel academia:** 8 grados por instrumento, con técnica, repertorio, ritmo, lectura a primera vista, teoría y entrenamiento auditivo; para voz, además, respiración, afinación y extensión. **No se usan las lecciones ni el contenido de Yousician.** | 2026-11-25 |
| D4 | **Repertorio incluido:** obras de dominio público o con licencia libre (OpenScore, PDMX, Mutopia, IMSLP de dominio público, cancioneros tradicionales), graduadas por niveles. **No se incluyen canciones modernas con derechos.** | 2026-11-25 |
| D5 | **Importador de canciones** (Guitar Pro, MusicXML, MIDI). Las importadas se tratan igual que las incluidas: análisis de dificultad y grado, versiones simplificadas por nivel, ejercicios sacados de los pasajes difíciles, partitura o tablatura y letra sincronizada. La letra solo sale si viene en el archivo; si no, el usuario la añade (texto o `.lrc`). | 2026-11-25 |
| D6 | **Plataforma:** app web instalable (PWA) para Android, iOS y Windows, que funciona sin conexión. Hay calibración del retardo de audio. En iOS no hay MIDI (Safari no lo soporta), así que allí el piano va por micrófono. Se sirve por HTTPS desde un alojamiento estático privado. Si hiciera falta, más adelante se puede empaquetar como app nativa con Capacitor. | 2026-11-25 |
| D7 | **Ubicación:** `E:\Repositorio\Musician`. | 2026-11-25 |
| D8 | **Nombre de la app:** Solfa. | 2026-11-25 |
| D9 | **Repositorio:** `badiacad/solfa`, privado, con rama principal `main`. | 2026-11-25 |
| P1 | **Progreso entre dispositivos:** se sincroniza con **Firebase**, en su plan gratuito. Solo sube el progreso, no el catálogo ni los archivos importados. Entra solo tu cuenta, protegida con reglas de seguridad. La app sigue funcionando sin conexión. | 2026-11-25 |
| P2 | **Marco del temario:** hay **dos itinerarios a elegir al arrancar**: exámenes graduados (8 grados, al estilo ABRSM, Trinity o Rockschool; clásico en piano y moderno en guitarra, bajo y voz) y conservatorio español (4 cursos de Elementales y 6 de Profesionales). Se sigue su estructura y su nivel, con contenido propio. Ejercicios y obras se etiquetan con grado y curso para reutilizarlos. | 2026-11-25 |
| D10 | **Desarrollo por vertical slices:** cada entrega se puede abrir, usar y probar en los dispositivos; el primer slice es el mínimo de punta a punta; cada slice cierra con instrucciones de prueba; las decisiones se corrigen al probar cada slice, sin esperar al final. | 2026-11-25 |
| P3 | **Primer slice: guitarra con notas sueltas.** Contenido propuesto: calibración del retardo, afinador, un ejercicio de grado 1 en modo práctica y actuación, y la app instalada en el móvil por HTTPS. El detalle se cierra en el roadmap. | 2026-11-25 |
| P4 | **Idiomas:** español, catalán e inglés, en la interfaz y en el temario. Los textos van separados del código desde el primer slice. | 2026-11-25 |
| P5 | **Alojamiento:** Cloudflare Pages, con HTTPS y Cloudflare Access para que solo entres tú. Firebase queda solo para sincronizar el progreso. Hay que comprobar en el primer slice que Access no rompe la PWA instalada ni el modo sin conexión. | 2026-11-25 |
| P6 | **Repertorio inicial:** pocas obras y muy revisadas, unas 8–12 por grado e instrumento, revisadas a mano (tonalidad, digitación, tablatura, nivel y licencia). El catálogo crece con cada slice. | 2026-11-25 |
| S1 | **Interfaz:** TypeScript + React, compilado con Vite. La vista de juego se dibuja aparte (S2). | 2026-11-25 |
| S2 | **Vista de juego:** WebGL con PixiJS, con Canvas 2D de respaldo. | 2026-11-25 |
| D11 | **Diseño bonito y profesional, nada cutre.** Antes de programar cada pantalla hay una maqueta visual de alta fidelidad para aprobar. Primero se define un sistema de diseño (colores, tipografía, espaciados, componentes y animaciones) y todo lo sigue. Cada slice se revisa también por su aspecto en móvil y PC, y no se da por hecho si no está a la altura. | 2026-11-25 |
| S3 | **Partituras, tablaturas e importación:** alphaTab. Lee Guitar Pro 3–7, MusicXML y MIDI, dibuja partitura y tablatura con letra y reproduce el acompañamiento. Licencia MPL-2.0. Su estilo se ajusta al sistema de diseño (D11). | 2026-11-25 |
| S4 | **Detección de tono (notas sueltas):** librería pequeña de licencia permisiva (candidata `pitchy`, algoritmo MPM, MIT) dentro de un AudioWorklet, envuelta en un módulo propio para poder cambiarla. Se mide con grabaciones reales de guitarra en el primer slice. | 2026-11-25 |
| S5 | **Detección de ataques (ritmo):** con librería, dentro del AudioWorklet y envuelta en un módulo propio. La librería concreta queda en la duda S5.1. | 2026-11-25 |
| S5.1 | **Librería de ataques:** aubio (`aubiojs`, compilada a WebAssembly, GPL-3.0), dentro del AudioWorklet y envuelta en el módulo propio de S5. Su licencia no afecta al uso personal; si algún día cambia el uso, se revisa o se sustituye por otra. | 2026-11-25 |
| S6 | **Acordes y varias notas a la vez:** modelo `basic-pitch` de Spotify (Apache-2.0) en el navegador, envuelto en un módulo propio. Llega en un slice posterior al primero; al empezarlo se mide su rendimiento en tus móviles. | 2026-11-25 |
| S7 | **Almacenamiento local:** IndexedDB con Dexie, para el catálogo, las canciones importadas, el progreso y los ajustes (calibración incluida). | 2026-11-25 |
| S8 | **Inicio de sesión en Firebase:** con cuenta de Google. Las reglas de seguridad solo dejan leer y escribir a tu cuenta. En el primer slice se comprueba que funciona en la PWA instalada en iOS. | 2026-11-25 |
| S9 | **PWA y modo sin conexión:** `vite-plugin-pwa` (Workbox). Genera el manifiesto y el *service worker*, guarda en caché la app con sus WebAssembly y modelos, y avisa de las actualizaciones. Su encaje con Cloudflare Access se comprueba en el primer slice (P5). | 2026-11-25 |
| S10 | **Traducciones:** i18next con `react-i18next`, para la interfaz y el temario en español, catalán e inglés. Cada idioma se carga cuando hace falta y queda disponible sin conexión. | 2026-11-25 |
| S11 | **Tests:** Vitest para la lógica (evaluación, puntuación, detección y temario) y Playwright para los flujos en Chromium, WebKit y Firefox. El audio se prueba siempre con grabaciones reales guardadas, inyectadas como micrófono, nunca con el micrófono en vivo. | 2026-11-25 |
| S13 | **Sistema de diseño:** Tailwind CSS + shadcn/ui (sobre Radix). Los componentes se adaptan a un sistema de diseño propio (colores, tipografía, espaciados, componentes y animaciones), definido antes de la primera pantalla (D11). | 2026-11-25 |
| S12 | **Integración continua y publicación:** GitHub Actions. Pasa Vitest y Playwright en cada PR y publica en Cloudflare Pages al fusionar en `main`. El token de Cloudflare lo guarda el usuario como secreto de GitHub; nunca va en el código. | 2026-11-25 |
| S14 | **Base de datos de Firebase:** Cloud Firestore, con el progreso en un documento por usuario y reglas de seguridad que solo dejan leer y escribir a tu cuenta. | 2026-11-25 |

## Dudas abiertas

Las dudas del producto (P1–P6) están todas resueltas.

Las del stack (S1–S13) están todas resueltas (`docs/specs/stack-tecnologico.md` §7). La S14, surgida al escribir `docs/tech-stack.md`, también.
