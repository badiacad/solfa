# Modelo de datos · Solfa

| Campo | Valor |
|---|---|
| Documento | Modelo de datos |
| Estado | APROBADO (2026-11-26) · rev. 1 APROBADA (2026-11-28) · rev. 2 APROBADA (2026-12-02) · rev. 3 APROBADA (2026-12-04) |
| Rama | `docs/spec-modelo` |
| Depende de | `docs/specs/modelo-datos.md` (dudas M1–M10 resueltas el 2026-11-26), `docs/business-logic.md` |
| Fecha | 2026-11-26 · rev. 1: 2026-11-28 · rev. 2: 2026-12-02 · rev. 3: 2026-12-04 |

## 1. Visión general

| Dónde | Qué guarda | Sale de |
|---|---|---|
| **Paquetes estáticos**, publicados con la app | El catálogo, por instrumento y grado | M2 |
| **IndexedDB (Dexie)**, en el dispositivo | Todo: catálogo descargado, importadas, intentos, progreso, estadísticas, ajustes y calibraciones | S7 |
| **Cloud Firestore**, en la nube | Solo el progreso resumido y los ajustes | P1, M5, M7 |
| **Archivo de exportación** (JSON) | Copia completa del dispositivo, con las importadas si quieres | M8, M10 |

Los valores marcados como **valor inicial** se ajustan al probar y se anotan en §11.

## 2. Identificadores (M1)

Los identificadores son legibles y estables: **no cambian nunca**, aunque se corrija el contenido o cambie su orden.

| Qué | Forma | Ejemplo |
|---|---|---|
| Instrumento | `gtr`, `baj`, `pno`, `voz` | `gtr` |
| Paquete | `<instrumento>.g<grado>` | `gtr.g1` |
| Lección | `<instrumento>.g<grado>.l<nn>` | `gtr.g1.l03` |
| Ejercicio | `<instrumento>.g<grado>.e<nn>` | `gtr.g1.e07` |
| Obra | `obra.<nombre>.<instrumento>` | `obra.greensleeves.gtr` |
| Prueba de nivel | `<instrumento>.g<grado>.prueba` | `gtr.g1.prueba` |
| Curso de conservatorio | `ee1`–`ee4` (Elementales) y `ep1`–`ep6` (Profesionales) | `ee2` |
| Canción importada | `imp.<huella SHA-256 del archivo>` | `imp.9f2c…` |
| Versión o ejercicio generado | `<importada>.s<tramo>` / `<importada>.e<nn>` | `imp.9f2c….s1` |
| Intento | UUID aleatorio, creado en el dispositivo | — |
| Dispositivo | UUID aleatorio, creado al instalar la app | — |

- **Pertenencia al paquete:** un ejercicio u obra pertenece al paquete del grado con el que está etiquetado. Lleva además su etiqueta de curso (P2).
- **Si un elemento cambia de grado,** conserva su identificador aunque el nombre ya no lo refleje: el grado se lee de su etiqueta.
- **Un test del catálogo** comprueba tres cosas: que no hay identificadores repetidos, que todos siguen la forma de esta tabla y que ninguno desaparece de una versión a la siguiente sin aparecer en la lista de retirados del paquete.

## 3. Catálogo en paquetes (M2, M3)

- **Un paquete por instrumento y grado.** Tiene un `manifest.json` (identificador, versión del contenido, lista de elementos y su huella) y los archivos de sus obras y ejercicios.
- **Cuándo llega:**
  - el grado 1 de cada instrumento viene dentro de la app;
  - los demás se descargan al entrar en su grado, o por adelantado desde ajustes.
- **Actualización:** al arrancar con conexión, la app compara la versión de cada paquete descargado con la publicada y actualiza solo los que cambiaron.
- **Formato de cada obra o ejercicio (M3):**
  - el **archivo original** (MusicXML o Guitar Pro), que dibuja alphaTab;
  - su **lista de notas esperadas**, en formato propio, que usa la evaluación.

  La lista se genera siempre desde el original al preparar el paquete. Nunca se edita a mano.

  *(rev. 1)* **En el grado 1 de V1** los ejercicios no tienen archivo original: se escriben en una descripción compacta (cuerda, traste y duración de cada nota, en `content/<instrumento>/<grado>/`) y la lista de notas se genera desde ella al arrancar la app. Así el primer slice no depende de alphaTab. Al llegar alphaTab (V4) se revisa si pasan a MusicXML.

### Lista de notas esperadas

Forma de cada lista:

| Campo | Qué es |
|---|---|
| `tempo` | Mapa de tempo: pulsos por minuto y en qué pulso cambian |
| `compas` | Mapa de compases (por ejemplo, 4/4 desde el pulso 0) |
| `notas[]` | Las notas esperadas, en orden |

Campos de cada nota:

| Campo | Qué es |
|---|---|
| `i` | Índice de la nota en la lista |
| `midi` | Número MIDI (0–127): da la nota y la octava (`R-NOTA`) |
| `inicio`, `duracion` | En pulsos, para que el tempo se pueda cambiar en el modo práctica |
| `compas` | Número de compás, para los resúmenes y los puntos débiles |
| `cuerda`, `traste` | Solo en guitarra y bajo |
| `mano` | Solo en piano: izquierda o derecha |
| `acorde` | Identificador compartido por las notas de un mismo acorde, con su fundamental marcada (`R-ACORDE`) |
| `silaba` | Texto de la letra, si la hay |

## 4. Tablas en el dispositivo (Dexie)

La base se llama `solfa`. Cada tabla aparece con su clave (la primera columna de índices) y sus índices.

### 4.1 Catálogo

| Tabla | Clave e índices | Campos principales |
|---|---|---|
| `paquetes` | `id`; `instrumento` | instrumento, grado, versión del contenido, fecha de descarga y tamaño |
| `lecciones` | `id`; `paquete`, `[instrumento+grado]`, `curso` | grado, curso, orden, clave del título (i18n), objetivo en estrellas (`R-PROG-2`) y lista de ejercicios y obras |
| `elementos` | `id`; `paquete`, `[instrumento+grado]`, `curso`, `tipo` | tipo (ejercicio u obra), grado, curso, archivo original, lista de notas, y fuente y licencia de la obra (registro de licencias, §3.4 del producto) |
| `listasNotas` | `id` | la lista de notas esperadas (§3) |
| `archivos` | `id`; `huella` | contenido binario, tipo (MusicXML, Guitar Pro, MIDI o `.lrc`) y huella SHA-256 |
| `pruebasNivel` | `id`; `[instrumento+grado]`, `curso` | ejercicios de la prueba y objetivo (`R-PROG-3`) |

### 4.2 Canciones importadas

| Tabla | Clave e índices | Campos principales |
|---|---|---|
| `importadas` | `id` (= `imp.<huella>`); `instrumento` | título, archivo, formato, instrumento, análisis (`R-IMP-1`), grado y curso propuestos, grado y curso corregidos (`R-IMP-3`), origen de la letra (archivo, texto pegado o `.lrc`) y fecha |
| `generados` | `id`; `importada`, `estado` | tipo (versión simplificada o ejercicio), tramo, lista de notas, estado (pendiente, aceptado o descartado; `R-IMP-6`) y si lo has retocado |

### 4.3 Progreso e historial

| Tabla | Clave e índices | Campos principales | Se sincroniza |
|---|---|---|---|
| `intentos` | `id`; `elemento`, `inicio`, `[elemento+modo]` | elemento, instrumento, modo (práctica o actuación), inicio, duración, tempo usado (%), puntuación, estrellas, desglose (notas, ritmo y afinación), calibración usada y dispositivo (M4). *(rev. 1)* La calibración usada es una copia del retardo en ms; sin calibración válida no se guarda. La práctica no lleva puntuación, estrellas ni desglose | No |
| `detalleIntentos` | `intento`; `inicio` | resultado de cada nota: índice, resultado de tono, resultado de ritmo, fracción afinada (voz) y compás. Se borra a los **90 días** (valor inicial; M9). *(rev. 1)* En actuación, una entrada por nota decidida; en práctica, una por **cada fallo** (una nota puede fallarse varias veces), con el ritmo `noExigido`. Como mucho **5000** entradas por intento | No |
| `progresoElementos` | `elemento`; `instrumento` | mejor puntuación, mejores estrellas, superado, fecha de superación y fecha de cambio. *(rev. 1)* Solo lo cambia la actuación; la mejor puntuación y las estrellas nunca bajan | Sí |
| `progresoLecciones` | `leccion`; `instrumento` | superada, fecha y cómo (lección o prueba de nivel) | Sí |
| `estadisticasDia` | `[fecha+dispositivo]`; `fecha` | minutos de práctica de ese dispositivo ese día (`R-STAT-1`) | Sí |
| `puntosDebiles` | `id` (= `instrumento.tipo.elemento`); `instrumento` | tipo de fallo, elemento, veces en las últimas 5 sesiones y última vez (`R-STAT-3`). *(rev. 3)* Solo los de este dispositivo; los recalcula el guardado de cada intento | Sí, resumido |
| `puntosDebilesOtros` *(rev. 3)* | `[dispositivo+id]`; `instrumento` | los puntos débiles de los demás dispositivos, con su `dispositivo`. Solo los escribe la sincronización (o la importación); como mucho 50 dispositivos. Inicio elige el principal entre los propios y estos | No (vienen de la nube) |

### 4.4 Ajustes y estado

| Tabla | Clave | Campos | Se sincroniza |
|---|---|---|---|
| `ajustes` | `clave` | valor y fecha de cambio. Claves: `itinerario`, `objetivoDiario`, `idioma`. *(rev. 2)* También `instrumento` (el que se aprende: se elige en el primer uso y se cambia en Ajustes, U11; el progreso va aparte por instrumento) y `tema` (`auto`, `claro` u `oscuro`). Un valor guardado que no sea válido se lee como el de por defecto | Sí |
| `calibraciones` | `[dispositivo+equipoAudio]` | retardo (ms), dispersión (ms) y fecha (`R-CAL`). *(rev. 1)* El equipo de audio es una huella corta del nombre del micrófono (SHA-256, 16 caracteres hexadecimales), o `predeterminado` si el navegador no da el nombre; nunca el `deviceId`, que identifica el hardware | No |
| `dispositivo` | `id` | identificador de este dispositivo. *(rev. 1)* Un UUID aleatorio creado la primera vez | No |
| `sincronizacion` | `clave` | ~~última sincronización y cola de cambios pendientes~~ *(rev. 3)* una sola fila: marca `pendiente` (no hay cola: se sube el resumen entero), última sincronización, último error (un código cerrado: `red`, `permiso`, `cuota`, `demasiadoGrande` o `desconocido`, nunca un mensaje) y fecha de cambio. Guardar un intento o un ajuste marca `pendiente` en la misma transacción. Al salir de la cuenta queda `pendiente`, sin rastro de la cuenta anterior | No |

### 4.5 Limpieza y espacio

- **Al arrancar,** la app borra de `detalleIntentos` lo que tenga más de 90 días.
- **Almacenamiento persistente:** la app pide al navegador que no borre los datos (`navigator.storage.persist()`). Si no lo concede, avisa de que conviene exportar.

## 5. Firestore (M5, M7)

```text
usuarios/{uid}                         documento raíz: ajustes (con su fecha de cambio) y versión del esquema
usuarios/{uid}/progreso/{instrumento}  elementos y lecciones superados, mejores puntuaciones y estrellas
usuarios/{uid}/estadisticas/{AAAA-MM}  minutos por día y por dispositivo
usuarios/{uid}/puntosDebiles/{dispositivo}  puntos débiles resumidos de ese dispositivo
```

- **Importadas:** su progreso va en `progreso/{instrumento}` bajo su identificador `imp.<huella>`, junto con su grado y curso corregidos y el estado de revisión de sus versiones y ejercicios (aceptado o descartado). La huella no revela nada del contenido. El archivo y los retoques manuales no se suben (P1). Los retoques solo viajan en la exportación.
- **Nunca se suben:** los intentos nota a nota, las calibraciones, el catálogo ni los archivos importados.
- **Escrituras agrupadas:** la app junta los cambios y sincroniza al terminar cada intento y al recuperar la conexión, para gastar poca cuota.
- **Reglas de seguridad:** solo tu `uid` puede leer y escribir en `usuarios/{uid}`, y nada más es accesible. El valor de tu `uid` se configura en Firebase y no se escribe en `docs/`.
- *(rev. 3)* **Forma de los documentos:** listas, no mapas, porque los ids llevan puntos. `usuarios/{uid}`: `{ versionEsquema: 1, ajustes: [...] }`; `progreso/{instrumento}`: `{ elementos: [...], lecciones: [...] }`; `estadisticas/{AAAA-MM}`: `{ dias: [...] }`; `puntosDebiles/{dispositivo}`: `{ puntos: [...] }`. Cada fila va sin el campo que ya da la ruta.
- *(rev. 3)* **Topes:** 900 KiB por documento (medido con la tabla de tamaños de Firestore), 10 000 filas por lista, 50 dispositivos por mes de estadísticas y 120 meses leídos. Un documento propio que no cabe se guarda en local y deja `pendiente` con el error `demasiadoGrande`.
- *(rev. 3)* **Nunca se escribe lo que no se ha entendido:** al reescribir un documento se conservan tal cual sus filas y campos desconocidos o inválidos, que nunca entran en la base local. Un documento con forma no entendida (otra versión del esquema, por encima de los topes) no se toca. Un documento leído inválido cuenta como «no traído», nunca como «vacío».

## 6. Fusión al sincronizar (M6)

Cada regla da el mismo resultado sea cual sea el orden en que sincronicen los dispositivos.

| Dato | Regla |
|---|---|
| Superado (elemento o lección) | Si está superado en algún lado, queda superado. Fecha: la más antigua |
| Mejor puntuación y estrellas | La mayor |
| Minutos por día | Cada dispositivo escribe solo su contador, que solo crece. Se queda el mayor de cada dispositivo, y el día suma los de todos |
| Puntos débiles | Cada dispositivo escribe los suyos, y se muestran todos juntos. *(rev. 3)* Cada dispositivo es dueño de su lista: la propia sale siempre de lo local (se sube aunque esté vacía) y la de otro dispositivo se toma entera de la nube. No caducan (V3-D13): gana el que más se repite |
| Ajustes | Gana el cambio más reciente, clave a clave |
| Grado corregido de una importada | Gana el cambio más reciente |
| Estado de revisión de un generado | Gana el cambio más reciente |

## 7. Exportar e importar (M8, M10)

```text
{
  "formato": "solfa-exportacion",
  "version": 1,
  "exportado": "<fecha y hora>",
  "dispositivo": "<id>",
  "ajustes": [...], "calibraciones": [...],      // (rev. 3) ajustes: filas con su fecha de cambio
  "progresoElementos": [...], "progresoLecciones": [...],
  "estadisticasDia": [...], "puntosDebiles": [...],
  "intentos": [...], "detalleIntentos": [...],
  "importadas": [...]   // opcional: con sus archivos y generados
}
```

- Al exportar eliges si incluir las importadas, que hacen el archivo más pesado. *(rev. 3)* Hasta V10 no hay importadas ni esa opción. El archivo se llama `solfa-AAAA-MM-DD.json` y no lleva los puntos débiles de otros dispositivos ni el estado de la sincronización.
- Al importar se fusiona con lo que hay usando las reglas de §6, sin borrar nada. Los intentos se añaden por su identificador, sin duplicarse.
- El campo `version` permite leer exportaciones antiguas. Cada cambio de formato lleva su conversión y su test.
- *(rev. 3)* **El archivo no es de confianza:**
  - antes de fusionar se enseña un resumen (fecha, lecciones superadas, elementos, días e intentos) y se confirma;
  - un archivo de más de 64 MiB se rechaza sin leerlo; cada fila se valida y como mucho se aceptan 10 000 filas por lista sincronizable y 200 000 intentos o detalles;
  - se ignoran las calibraciones y los puntos débiles del propio dispositivo; los puntos débiles de otro solo entran si aún no hay lista suya; un detalle solo entra si su intento tiene el mismo inicio;
  - se rechaza entero si algún documento de la nube dejaría de caber, si queda por encima del 50 % del tope y ha crecido, o si un mes pasaría de 50 dispositivos contando el propio;
  - todo va en una transacción: si algo falla, no cambia nada. Solo marca `pendiente` si cambia algo que se sube.
- *(rev. 3)* Tras borrar los datos y restaurar, la app tiene otro id de dispositivo: los puntos débiles del archivo quedan como de otro dispositivo, igual que llegarían por la sincronización.
- **Huella de una importada:** al importar un archivo, la app calcula su SHA-256. Si ya existe `imp.<huella>`, en el dispositivo o en Firestore, recupera su progreso, su grado corregido y el estado de revisión de sus versiones.

## 8. Versiones del esquema

- La base de Dexie lleva un número de versión. Cada cambio de tablas o índices sube la versión y lleva su migración y su test.
- Las migraciones **nunca borran datos tuyos**: progreso, intentos, ajustes, calibraciones ni importadas.
- El catálogo se puede borrar y volver a descargar sin perder nada, porque el progreso apunta a identificadores estables (§2).
- El documento raíz de Firestore guarda la versión de su esquema, para migrar también lo sincronizado.
- *(rev. 3)* Versiones en V3: **v3** añade `sincronizacion`; **v4** añade `puntosDebilesOtros`.

## 9. Qué necesita el primer slice

| Tabla | Para qué |
|---|---|
| `paquetes`, `lecciones`, `elementos`, `listasNotas`, `archivos` | Un ejercicio de grado 1 de guitarra |
| `intentos`, `detalleIntentos`, `progresoElementos` | Modo práctica y actuación |
| `progresoLecciones` *(rev. 1)* | Desbloquear la lección siguiente (se adelantó al primer slice) |
| `calibraciones`, `dispositivo`, `ajustes` | Calibración e idioma |

Firestore, la exportación y las importadas llegan en sus propios slices.

## 10. Riesgos

- **Safari borra los datos:** se mitiga con la PWA instalada, el almacenamiento persistente (§4.5) y la exportación (§7).
- **Cuota de Firestore:** se mitiga con escrituras agrupadas y subiendo solo resúmenes (§5).
- **Paquetes grandes:** se miden en el primer slice. Si un grado pesa demasiado, se parte en más paquetes sin cambiar los identificadores.

## 11. Cambios

| Fecha | Parte | Cambio |
|---|---|---|
| 2026-11-26 | Todo | Primera versión |
| 2026-12-04 | rev. 3 (APROBADA) | V3: §4.3 `puntosDebilesOtros`; §4.4 `sincronizacion` como marca de pendiente con último error; §5 forma de los documentos, topes y no escribir lo no entendido; §6 puntos débiles por dispositivo; §7 `ajustes` como lista, importación de un archivo no confiable; §8 esquemas v3 y v4 |
| 2026-12-02 | rev. 2 (APROBADA) | §4.4: claves de ajustes `instrumento` y `tema`, que ya usan las pantallas P1 y P14 |
| 2026-11-28 | rev. 1 (APROBADA) | §3: ejercicios del grado 1 en descripción compacta, sin archivo original; §4.3: calibración usada opcional, detalle de práctica por fallo con tope de 5000, progreso solo desde actuación; §4.4: forma del dispositivo y del equipo de audio; §9: `progresoLecciones` en el primer slice |
