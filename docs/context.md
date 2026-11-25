# Contexto · Solfa

## Objetivo

App para aprender a tocar **guitarra, bajo y piano**, y a **cantar**, que funciona como Yousician: escucha lo que tocas, te corrige y te puntúa. Nivel de herramienta para una academia de música, con un diseño propio.

Es una app de **uso personal**: no se distribuye ni se comercializa.

## Estado

- **Fase:** definición del producto, antes de la spec.
- **Carpeta:** `E:\Repositorio\Musician`, con git (rama `main`) enlazado a `badiacad/solfa`. Todavía sin ningún commit.
- **Siguiente paso:** primer commit de `docs/context.md` en `main` y después la spec del producto en DRAFT.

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

## Dudas abiertas

- Stack web: framework, renderizado de partituras y tablaturas, detección de tono.
- Alojamiento HTTPS.
- Orden de las fases (por qué instrumento y qué funciones empezar).
