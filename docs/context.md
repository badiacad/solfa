# Contexto · Solfa

## Objetivo

App para aprender a tocar **guitarra, bajo y piano**, y a **cantar**, que funciona como Yousician: escucha lo que tocas, te corrige y te puntúa. Nivel de herramienta para una academia de música, con un diseño propio.

Es una app de **uso personal**: no se distribuye ni se comercializa.

## Estado

- **Fase:** spec del producto **APROBADA** el 2026-11-25 (`docs/specs/producto-solfa.md`).
- **Carpeta:** `E:\Repositorio\Musician`, con git (rama `main`) enlazado a `badiacad/solfa`. Primer commit `d569820` en `main`.
- **Siguiente paso:** commit y PR en borrador de la spec en la rama `docs/spec-producto`, cuando haya OK. Después, la spec del stack.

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

## Dudas abiertas

Las dudas del producto (P1–P6) están todas resueltas.

El stack web (framework, motor de partituras, detección de tono y de acordes) se decide en su propia spec.
