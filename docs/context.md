# Contexto · Solfa

## Objetivo

App para aprender a tocar **guitarra, bajo y piano**, y a **cantar**, que funciona como Yousician: escucha lo que tocas, te corrige y te puntúa. Nivel de herramienta para una academia de música, con un diseño propio.

Es una app de **uso personal**: no se distribuye ni se comercializa.

## Estado

- **Fase:** spec del producto **APROBADA** el 2026-11-25 (`docs/specs/producto-solfa.md`), fusionada en `main` (PR #1, `9d38b7f`). Spec del stack y `docs/tech-stack.md` **APROBADOS** el 2026-11-25 y fusionados en `main` (PR #2, `b2f029f`).
- **Carpeta:** `E:\Repositorio\Musician`, con git (rama `main`) enlazado a `badiacad/solfa`. Primer commit `d569820` en `main`.
- **Dudas del stack:** S1–S14 resueltas el 2026-11-25. Las versiones de `tech-stack.md` se consultaron en npm ese día.
- **Spec de lógica de negocio APROBADA** el 2026-11-25 (`docs/specs/logica-negocio.md`), con las dudas L1–L14 resueltas. `docs/business-logic.md` **APROBADO** el mismo día; los dos fusionados en `main` (PR #3, `70a8e91`).
- **Spec del modelo de datos APROBADA** el 2026-11-26 (`docs/specs/modelo-datos.md`), con las dudas M1–M10 resueltas. `docs/domain-model.md` **APROBADO** el mismo día. Rev. 1 de `docs/tech-stack.md` (§3, por M7) **APROBADA** el mismo día. Todo sin subir todavía.
- **Siguiente paso:** commit y PR en la rama `docs/spec-modelo` (con OK). Después, UI (con maquetas, D11) y roadmap.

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
| S14 | **Base de datos de Firebase:** Cloud Firestore, con el progreso en un documento por usuario y reglas de seguridad que solo dejan leer y escribir a tu cuenta. La forma del progreso la matiza M7 (documento raíz y subcolecciones). | 2026-11-25 |
| L1 | **Tono en guitarra, bajo y piano:** la nota cuenta como acertada si es la correcta, redondeando al semitono más cercano; la afinación no penaliza. Antes del ejercicio se avisa si el instrumento está desafinado. | 2026-11-25 |
| L2 | **Octava:** exacta siempre en guitarra, bajo y piano. Tocar la nota en otra octava es un fallo propio, "octava equivocada", distinto de "nota equivocada". | 2026-11-25 |
| L3 | **Ventana de ritmo:** proporcional al tempo y más estrecha en grados altos; distingue a tiempo, adelantada y atrasada, con el retardo del dispositivo ya descontado. Los valores iniciales van en `business-logic.md` y se ajustan en el primer slice. | 2026-11-25 |
| L4 | **Calibración del retardo:** se pide la primera vez en cada dispositivo y al detectar un cambio de micrófono o auriculares, y se puede repetir a mano desde ajustes. Se guarda por dispositivo y equipo de audio, y no se repite al volver a uno ya calibrado. | 2026-11-25 |
| L5 | **Modo práctica:** espera a la nota correcta y no puntúa. Al terminar enseña un resumen sin nota, con los pasajes más fallados y un tempo sugerido. Los fallos se guardan para las estadísticas y los puntos débiles. | 2026-11-25 |
| L6 | **Puntuación del modo actuación:** media ponderada de notas, ritmo y afinación, de 0 a 100, con el desglose a la vista y sin bonus de racha. En guitarra, bajo y piano la afinación no cuenta (L1) y su peso pasa a notas y ritmo. Los pesos iniciales van en `business-logic.md` y se ajustan al probar. | 2026-11-25 |
| L7 | **Estrellas:** 3, con umbrales fijos sobre la puntuación de 0 a 100. Los umbrales iniciales van en `business-logic.md`. | 2026-11-25 |
| L8 | **Desbloqueo de lecciones:** lineal; la siguiente lección se abre al llegar al objetivo, que se expresa en estrellas y fija cada lección. Una prueba de nivel, hecha con ejercicios del propio grado o curso, permite saltárselo. | 2026-11-25 |
| L9 | **Cambio de itinerario:** se puede cambiar desde ajustes, y lo ya superado en ejercicios y obras compartidos cuenta en los dos itinerarios. Al cambiar, la app te coloca en el primer grado o curso incompleto, desde donde puedes hacer una prueba de nivel (L8). | 2026-11-25 |
| L10 | **Estadísticas:** un día cuenta para la racha si llegas al objetivo diario de minutos, que eliges tú y puedes cambiar. Un punto débil es un fallo repetido en las últimas sesiones, separado por tipo (nota, octava, ritmo, afinación y técnica), y puede convertirse en ejercicios. | 2026-11-25 |
| L11 | **Voz, afinación:** una nota cantada cuenta como afinada según el porcentaje del tiempo sostenido dentro de un margen, admitiendo el vibrato natural, con más exigencia en grados altos. El margen y el porcentaje iniciales van en `business-logic.md` y se ajustan en el slice de voz. | 2026-11-25 |
| L12 | **Acordes:** por micrófono, un acorde cuenta como acertado si suena la mayoría de sus notas, con la fundamental siempre; en grados altos tienen que sonar todas. Con teclado MIDI, en piano, todas desde el principio. Qué es "mayoría" según el tipo de acorde va en `business-logic.md`. | 2026-11-25 |
| L13 | **Grado de las importadas:** la app propone grado y curso analizando tempo, ritmos, extensión, saltos y posiciones o técnica, y tú puedes corregirlo. Los criterios por instrumento van en `business-logic.md` y se ajustan con las canciones importadas. | 2026-11-25 |
| L14 | **Versiones simplificadas y ejercicios de las importadas:** los genera la app automáticamente (menos notas, ritmos más simples, acordes reducidos, tempo bajo, y ejercicios de los pasajes difíciles), y tú los revisas, descartas o retocas antes de usarlos. | 2026-11-25 |
| M1 | **Identificadores del catálogo:** legibles y estables (por ejemplo `gtr.g1.l03`), que no cambian nunca aunque el contenido se corrija o se reordene. La versión del contenido se guarda aparte. Un test comprueba que no hay dos iguales ni desaparece ninguno sin aviso. | 2026-11-26 |
| M2 | **Llegada del catálogo:** en paquetes estáticos por instrumento y grado, publicados junto a la app. Cada paquete se descarga al entrar en su grado y queda guardado para usarlo sin conexión; solo se actualiza el que cambia. El grado 1 de cada instrumento viene incluido en la app, y desde ajustes se pueden descargar otros grados por adelantado. | 2026-11-26 |
| M3 | **Formato de obras y ejercicios:** se guardan el archivo original (MusicXML o Guitar Pro), que dibuja alphaTab, y un formato propio con la lista de notas esperadas (tono, octava, momento, duración, cuerda y traste), que usa la evaluación. El formato propio se genera siempre desde el original, al preparar el catálogo y al importar. Las versiones simplificadas y los ejercicios generados se guardan en el formato propio. | 2026-11-26 |
| M4 | **Intentos:** de cada intento, en modo práctica o actuación, se guardan el resumen (modo, puntuación, estrellas y desglose) y el resultado de cada nota (tipo de fallo y sitio en la obra). No se guarda audio. | 2026-11-26 |
| M5 | **Qué se sincroniza:** lo superado, las mejores puntuaciones y estrellas, las estadísticas diarias, los puntos débiles resumidos y los ajustes (itinerario, objetivo diario e idioma). No se suben la calibración (es de cada dispositivo), los intentos nota a nota (se quedan en el dispositivo donde tocaste) ni las importadas (P1). | 2026-11-26 |
| M6 | **Conflictos de sincronización:** fusión por reglas según el dato. Lo superado nunca se pierde, estrellas y puntuaciones se quedan con la mejor, los minutos de práctica de cada dispositivo se suman y en los ajustes gana el último cambio. Así el orden en que sincronicen los dispositivos no cambia el resultado. | 2026-11-26 |
| M7 | **Forma del progreso en Firestore:** un documento raíz por usuario, con subcolecciones de progreso por instrumento y de estadísticas por mes. Evita el límite de 1 MiB por documento y cada sincronización escribe solo lo que cambió. Matiza el "documento por usuario" de S14. | 2026-11-26 |
| M8 | **Exportar e importar:** un archivo JSON con todo (progreso, ajustes, historial local y calibraciones) y el número de versión del formato. Al importarlo se fusiona con los datos del dispositivo usando las reglas de M6, sin pisar nada. Las importadas se tratan en M10. | 2026-11-26 |
| M9 | **Historial en el dispositivo:** el detalle nota a nota se guarda 90 días (valor inicial) y se borra solo; el resumen de cada intento se guarda para siempre, y de él salen las estadísticas y la evolución de las puntuaciones. | 2026-11-26 |
| M10 | **Importadas en otro dispositivo:** el archivo solo vive en el dispositivo donde se importa (P1), pero puede ir en la exportación (M8, opcional). Cada importada se identifica por la huella SHA-256 de su contenido: al importar el mismo archivo en otro dispositivo, recupera su progreso, su grado corregido y sus versiones revisadas. Su progreso se sincroniza bajo esa huella, que no revela el contenido. | 2026-11-26 |

## Dudas abiertas

Las dudas del producto (P1–P6) están todas resueltas.

Las del stack (S1–S13) están todas resueltas (`docs/specs/stack-tecnologico.md` §7). La S14, surgida al escribir `docs/tech-stack.md`, también.
