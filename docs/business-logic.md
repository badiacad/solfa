# Lógica de negocio · Solfa

| Campo | Valor |
|---|---|
| Documento | Lógica de negocio |
| Estado | APROBADO (2026-11-25) · rev. 1 APROBADA (2026-11-28) · rev. 2 APROBADA (2026-12-02) |
| Rama | `docs/spec-logica` |
| Depende de | `docs/specs/logica-negocio.md` (dudas L1–L14 resueltas el 2026-11-25) |
| Fecha | 2026-11-25 · rev. 1: 2026-11-28 · rev. 2: 2026-12-02 |

## 1. Cómo leer este documento

- **rev. 1 (APROBADA, 2026-11-28):** recoge las decisiones tomadas al programar el primer slice (V1), donde las reglas no fijaban un valor. Lo nuevo va marcado con *(rev. 1)*; el resumen está en §13.
- Cada regla tiene un identificador (`R-NOTA-1`, `R-RITMO-2`…) que citan el código y los tests.
- Los números marcados como **valor inicial** son el punto de partida. Se ajustan al probar cada slice con grabaciones reales y con tu instrumento, y cada cambio se anota aquí con su fecha.
- Cuando una regla depende del **grado**, se usa el grado con el que está etiquetado el ejercicio o la obra. En el itinerario de conservatorio, cada ejercicio u obra lleva también su etiqueta de grado (P2), y se usa esa.
- Todos los tiempos se miden con el retardo del dispositivo ya descontado (`R-CAL`).
- Para la exigencia, los grados se agrupan en tres tramos: **inicial** (grados 1–2), **medio** (3–5) y **avanzado** (6–8).

## 2. Resultado de cada nota

Cada nota esperada termina con uno de estos resultados, que se muestran al momento:

| Resultado | Cuándo |
|---|---|
| Acierto | Nota y octava correctas (`R-NOTA`), a tiempo (`R-RITMO`) y, en voz, afinada (`R-VOZ`) |
| Nota equivocada | Suena otra nota |
| Octava equivocada | Suena la nota correcta en otra octava (`R-NOTA-2`) |
| Adelantada / Atrasada | Nota correcta fuera de la ventana "a tiempo", pero dentro de la de tolerancia (`R-RITMO-2`) |
| No tocada | No suena nada válido dentro de la ventana de tolerancia |
| Desafinada | Solo en voz: nota correcta, pero sostenida fuera del margen (`R-VOZ`) |

Una nota puede tener a la vez un resultado de tono y uno de ritmo (por ejemplo, correcta y atrasada). Las dos cosas se registran por separado para la puntuación (`R-PUNT`) y los puntos débiles (`R-STAT`).

## 3. Tono y octava (L1, L2)

- **R-NOTA-1:** en guitarra, bajo y piano, la nota detectada se redondea al semitono más cercano. Si coincide con la esperada, el tono es correcto. La afinación no penaliza.
- **R-NOTA-2:** la octava tiene que ser exacta. Si la nota coincide pero la octava no, el resultado es "octava equivocada".
- **R-NOTA-3:** si la desviación media de las notas detectadas supera **20 cents** (valor inicial) durante la comprobación previa al ejercicio, se avisa de que el instrumento parece desafinado y se ofrece abrir el afinador. El aviso no impide tocar.
- **R-NOTA-4:** con teclado MIDI no hay detección: la nota recibida es la que cuenta.
- **R-NOTA-5** *(rev. 1)*: por micrófono, una **nota oída** es un ataque (el golpe de la cuerda) seguido de **2 lecturas seguidas del mismo semitono**, tomadas solo de lo que suena después del ataque. Si en **0,4 s** (valor inicial) no hay dos lecturas iguales, ese ataque no da nota. Así una palmada o un roce no cuentan como nota, y dos notas iguales seguidas cuentan dos veces.
- **R-NOTA-6** *(rev. 1)*: una lectura de tono solo vale si es clara (claridad ≥ **0,9**), tiene volumen suficiente (≥ **−45 dB**) y está entre **35 y 1400 Hz** (valores iniciales). Si no, cuenta como silencio.
- **R-NOTA-7** *(rev. 2)*: mientras la última nota oída **sigue sonando** (no ha bajado de **−45 dB**), otro ataque con la **misma nota** solo cuenta como nota nueva si el volumen **sube al menos 6 dB** (valor inicial) respecto a los **30 ms** anteriores al ataque. Una cuerda pulsada muy fuerte vibra con altibajos que parecen ataques; una pulsación nueva sube el volumen y un altibajo, no. Si la nota se ha apagado o es otra nota, cuenta como siempre (`R-NOTA-5`). El valor de 6 dB se ajusta con la prueba en los dispositivos.

### Afinador y prueba de sonido *(rev. 1)*

- **R-AFIN-1:** el afinador marca la cuerda **afinada** a ±**5 cents** o menos, **un poco** alta o baja hasta **20 cents** y, por encima, alta o baja (valores iniciales).
- **R-AFIN-2:** en la prueba de sonido de antes de calibrar, una cuerda al aire **se oye** si suena a menos de **50 cents** (medio semitono) de su nota (valor inicial).

## 4. Ritmo (L3)

- **R-RITMO-1:** las ventanas son una fracción de la duración del pulso, que depende del tempo. A 60 pulsos por minuto el pulso dura 1000 ms, y a 120 dura 500 ms.
- **R-RITMO-2:** valores iniciales:

| Tramo | Ventana "a tiempo" | Ventana de tolerancia (adelantada o atrasada) |
|---|---|---|
| Inicial (1–2) | ±15 % del pulso | ±50 % del pulso |
| Medio (3–5) | ±10 % del pulso | ±40 % del pulso |
| Avanzado (6–8) | ±7 % del pulso | ±30 % del pulso |

- **R-RITMO-3:** la ventana "a tiempo" nunca baja de **±40 ms** ni pasa de **±150 ms** (valores iniciales). Así no es imposible a tempo rápido ni demasiado blanda a tempo lento.
- **R-RITMO-4:** si la nota correcta suena fuera de la ventana de tolerancia, el resultado es "no tocada" (*rev. 1:* en tono y en ritmo).
- **R-RITMO-5** *(rev. 1)*: en el modo actuación, cada nota oída se asigna a una nota esperada que aún no tenga resultado y en cuya ventana de tolerancia caiga: primero la **de la misma altura más cercana**; si no hay ninguna, la **primera pendiente**. Una nota oída que no cae en ninguna ventana **no penaliza** (se ignora).
- **R-RITMO-6** *(rev. 1)*: una nota esperada se cierra como "no tocada" cuando pasa su ventana de tolerancia más **0,6 s** (valor inicial), el tiempo que necesita la escucha para decidir una nota (`R-NOTA-5`).

## 5. Calibración del retardo (L4)

- **R-CAL-1:** se pide la primera vez en cada dispositivo y cada vez que la app detecta un cambio de micrófono o de salida de audio (por ejemplo, unos auriculares Bluetooth). También se puede repetir a mano desde ajustes.
- **R-CAL-2:** se guarda una calibración por dispositivo y equipo de audio. Al volver a uno ya calibrado, se usa la guardada sin preguntar.
- **R-CAL-3:** la calibración consiste en tocar o dar palmadas siguiendo **8 clics** (valor inicial). El retardo es la mediana de las diferencias. Si la dispersión supera **30 ms** (valor inicial), se pide repetirla.
  - *(rev. 1)* detalle:
    - los clics van a **120 pulsos por minuto**, tras **1,5 s** de preparación (valores iniciales);
    - cada clic se empareja con la **primera palmada que llega después**, hasta **500 ms** más tarde, sin reutilizar palmadas;
    - la dispersión es la **desviación absoluta mediana** de las diferencias;
    - hacen falta al menos **6 de 8 parejas** (valor inicial); si no, se pide repetirla.
- **R-CAL-4:** sin calibración válida, el modo actuación no puntúa el ritmo y lo avisa. *(rev. 1)* Entonces el peso del ritmo pasa a las notas (la puntuación es solo de notas) y el resultado de una nota correcta se muestra como "acierto", sin decir si fue a tiempo. Un retardo guardado fuera de **0–500 ms** cuenta como sin calibración.

## 6. Modo práctica (L5)

- **R-PRAC-1:** la canción se para en cada nota hasta que suena la correcta (`R-NOTA`). El ritmo no se exige.
- **R-PRAC-2:** el modo práctica no da puntuación ni estrellas.
- **R-PRAC-3:** cada fallo se guarda, con su tipo y su sitio en la canción, para las estadísticas y los puntos débiles (`R-STAT`).
- **R-PRAC-4:** al terminar, se muestra un resumen sin nota:
  - los **3 compases con más fallos** (valor inicial);
  - un tempo sugerido: bajar un **10 %** si fallaste más del **20 %** de las notas, y subir un **5 %** si fallaste menos del **5 %** (valores iniciales).
  - *(rev. 1)* detalle:
    - el porcentaje de notas falladas cuenta **notas distintas** con algún fallo: repetir una nota hasta acertarla no la cuenta dos veces;
    - el tempo sugerido se calcula sobre el tempo con el que acabaste, se redondea y queda entre el **1 %** y el **100 %**;
    - además se muestra el tiempo tocando y **el error que más se repite**: la pareja nota esperada → nota que sonó más frecuente, si se repite **2 veces** o más (valor inicial).
- **R-PRAC-5** *(rev. 1)*: el tempo de práctica va del **10 %** al **100 %** en pasos de **5 %**, y la pista arranca **2 pulsos** antes de la primera nota (valores iniciales). Se puede pausar.
- **R-PRAC-6** *(rev. 1)*: cuando suena otra nota, se dice cuál ha sonado y, si la diferencia cabe en la posición de la mano (hasta **4 trastes**, valor inicial), cuántos trastes subir o bajar; si es la misma nota exactamente una octava arriba o abajo, se dice así.

## 7. Modo actuación: puntuación y estrellas (L6, L7)

- **R-PUNT-1:** cada nota aporta tres valores entre 0 y 1:
  - **notas:** 1 si el tono y la octava son correctos; 0 si no;
  - **ritmo:** 1 a tiempo; 0,5 adelantada o atrasada; 0 no tocada;
  - **afinación** (solo voz): la fracción del tiempo dentro del margen (`R-VOZ`).
- **R-PUNT-2:** cada parte es la media de sus notas, y la puntuación final, de 0 a 100, es su media ponderada. Pesos iniciales:

| Instrumento | Notas | Ritmo | Afinación |
|---|---|---|---|
| Guitarra, bajo y piano | 60 % | 40 % | — |
| Voz | 40 % | 30 % | 30 % |

- **R-PUNT-3:** se muestra siempre el desglose por partes. No hay bonus por rachas ni multiplicadores.
- **R-PUNT-4:** el ritmo de una nota solo cuenta si su tono es correcto. Una nota equivocada a tiempo no suma ritmo.
- **R-EST-1:** 3 estrellas, con umbrales iniciales: ★ desde 60, ★★ desde 80 y ★★★ desde 95.

## 8. Progreso en el temario (L8, L9)

- **R-PROG-1:** las lecciones se abren en orden. Una lección se supera al conseguir su objetivo en el modo actuación.
- **R-PROG-2:** el objetivo de cada lección se expresa en estrellas y lo fija la propia lección. Por defecto es **★★** (valor inicial). *(rev. 1)* Si un ejercicio está en varias lecciones, en su pantalla de resultado cuenta el objetivo más bajo de ellas, pero cada lección se supera con el suyo. El progreso de un ejercicio (mejor puntuación y estrellas) nunca baja.
- **R-PROG-3:** la prueba de nivel de un grado o curso usa ejercicios suyos. Se supera con **★★** o más en todos (valor inicial), y entonces se dan por superadas todas sus lecciones.
- **R-ITIN-1:** el itinerario se elige al arrancar y se puede cambiar en ajustes.
- **R-ITIN-2:** un ejercicio u obra superado cuenta en los dos itinerarios, porque lleva etiqueta de grado y de curso.
- **R-ITIN-3:** al cambiar de itinerario, la app te coloca en el primer grado o curso que no tengas completo. Desde ahí puedes hacer su prueba de nivel.

## 9. Estadísticas (L10)

- **R-STAT-1:** el tiempo de práctica solo cuenta mientras hay un ejercicio o canción en marcha, en cualquiera de los dos modos. El tiempo en menús no cuenta.
- **R-STAT-2:** el objetivo diario lo eliges al empezar y se puede cambiar; por defecto, **15 minutos** (valor inicial). Un día cuenta para la racha si llegas al objetivo. El día cambia a medianoche, hora del dispositivo.
- **R-STAT-3:** un punto débil es un mismo tipo de fallo (nota, octava, ritmo, afinación o técnica) en el mismo elemento (nota, paso o técnica) que se repite **3 veces o más en las últimas 5 sesiones** (valor inicial).
- **R-STAT-4:** cada punto débil se puede convertir en un ejercicio generado para practicarlo.

## 10. Voz (L11)

- **R-VOZ-1:** se mide la fracción del tiempo que la nota sostenida queda dentro de un margen de cents respecto a la nota esperada.
- **R-VOZ-2:** para admitir el vibrato natural, la altura se suaviza con una media móvil de **150 ms** (valor inicial) antes de compararla.
- **R-VOZ-3:** valores iniciales:

| Tramo | Margen | Tiempo mínimo dentro del margen para "afinada" |
|---|---|---|
| Inicial (1–2) | ±35 cents | 70 % |
| Medio (3–5) | ±25 cents | 80 % |
| Avanzado (6–8) | ±15 cents | 85 % |

## 11. Acordes (L12)

- **R-ACORDE-1:** por micrófono, en los tramos inicial y medio, un acorde se acierta si suena la fundamental y la mayoría de sus notas:
  - en un acorde de 3 notas, 2 de 3;
  - en uno de 4 notas, 3 de 4;
  - en uno de 5 notas o más, todas menos una.
- **R-ACORDE-2:** en el tramo avanzado tienen que sonar todas sus notas.
- **R-ACORDE-3:** con teclado MIDI (piano) tienen que sonar todas sus notas en cualquier grado.
- **R-ACORDE-4:** las notas de un acorde cuentan como simultáneas si empiezan dentro de la ventana "a tiempo" (`R-RITMO-2`). El rasgueo de guitarra se mide desde la primera nota.

## 12. Canciones importadas (L13, L14)

- **R-IMP-1:** al importar, la app mide estos criterios por instrumento:
  - tempo;
  - valor rítmico más corto y síncopas;
  - extensión: la nota más grave y la más aguda;
  - salto más grande;
  - densidad: notas por segundo;
  - técnica:
    - en guitarra y bajo, los trastes usados y los cambios de posición;
    - en piano, las dos manos a la vez y los acordes;
    - en voz, la tesitura.
- **R-IMP-2:** cada criterio se compara con los rangos de cada grado, que se definen en el temario. El grado propuesto es el del criterio más exigente, y el curso propuesto es el que corresponde a ese grado.
- **R-IMP-3:** puedes corregir el grado y el curso propuestos. Tu corrección es la que vale.
- **R-IMP-4:** las versiones simplificadas se generan por tramo:
  - **inicial:** solo las notas en los tiempos fuertes; ritmos de negra o más largos; acordes reducidos a la fundamental y la quinta; tempo al **70 %**;
  - **medio:** sin adornos; ritmos de corchea o más largos; acordes de 3 notas; tempo al **85 %**;
  - **avanzado:** la original.

  Los porcentajes son valores iniciales.
- **R-IMP-5:** los pasajes difíciles son los **4 compases** (valor inicial) con más dificultad según `R-IMP-1`, más los que acumulan tus fallos (`R-STAT-3`). Se ofrecen como ejercicios en bucle, con el tempo subiendo del **70 % al 100 %** en pasos del 10 % (valores iniciales).
- **R-IMP-6:** las versiones y los ejercicios generados quedan pendientes de tu revisión: puedes usarlos, descartarlos o retocarlos. Hasta que los revises no entran en las lecciones.

## 13. Cambios

| Fecha | Regla | Cambio |
|---|---|---|
| 2026-11-25 | Todas | Primera versión |
| 2026-12-02 | rev. 2 (APROBADA) | R-NOTA-7: una nota repetida mientras la anterior suena solo cuenta con 6 dB de subida (fallo visto en el Android: una pulsación fuerte contaba varias notas; V1.31) |
| 2026-11-28 | rev. 1 (APROBADA) | Decisiones del primer slice: R-NOTA-5 y R-NOTA-6 (nota oída y lectura válida), R-AFIN-1 y R-AFIN-2 (afinador y prueba de sonido), R-RITMO-4 aclarada, R-RITMO-5 y R-RITMO-6 (asignación y cierre en actuación), R-CAL-3 y R-CAL-4 detalladas, R-PRAC-4 detallada, R-PRAC-5 y R-PRAC-6 (tempo, preparación y consejo), R-PROG-2 aclarada |
