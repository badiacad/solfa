import { RETARDO_MAXIMO_MS } from '../audio/calibracion/calibracion.ts'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { evaluarNota, ventanasRitmo, type ResultadoNota, type VentanasRitmo } from '../evaluacion/nota.ts'
import { puntuar, type Puntuacion } from '../evaluacion/puntuacion.ts'
import { ESPERA_ALTURA_S, type NotaOida } from './escucha.ts'
import { listaValida } from './listaValida.ts'
import { PULSOS_PREPARACION } from './motorPractica.ts'

/**
 * Motor del modo actuación (R-RITMO, R-PUNT, R-CAL-4): la pista avanza al tempo original sin pararse. Cada nota
 * oída, con el retardo calibrado descontado, se asigna a la nota esperada pendiente más cercana dentro de la
 * ventana de tolerancia; la primera que llega es la que cuenta. Las notas cuya ventana pasa sin nada, "no tocada".
 *
 * Decisiones propias (business-logic no las fija): una nota oída que no cae en la ventana de ninguna esperada no
 * penaliza (un roce, un ruido); y una nota se da por no tocada cuando ya no puede llegar nada para ella (su ventana
 * más lo que tarda la escucha en fijar una altura, `MARGEN_ESCUCHA_S`).
 */

/** Holgura sobre la espera de la escucha: la ventana de altura (TAMANO_VENTANA de tono.ts, ~85 ms) y el reparto de bloques. Si la ventana crece, subirla. */
const HOLGURA_ESCUCHA_S = 0.2
/** Lo que tarda como mucho la escucha en dar una nota tras su ataque (ventana de altura y espera). */
export const MARGEN_ESCUCHA_S = ESPERA_ALTURA_S + HOLGURA_ESCUCHA_S

const S_POR_MINUTO = 60
const MS_POR_S = 1000

export interface OpcionesActuacion {
  /** Grado del ejercicio, para las ventanas de ritmo (R-RITMO-2). */
  grado: number
  /** Retardo calibrado de este dispositivo y equipo (R-CAL); `null` si no hay calibración válida (R-CAL-4). */
  retardoMs: number | null
}

export interface MotorActuacion {
  posicion(ahoraS: number): number
  /** Una nota oída (instante en el reloj de audio, sin descontar el retardo). */
  oir(nota: NotaOida): void
  /** Da por no tocadas las notas cuya ventana ya pasó. Se llama en cada fotograma. */
  cerrarHasta(ahoraS: number): void
  /** Resultado de cada nota, en orden de la lista; `null` mientras está pendiente. */
  resultados(): readonly (ResultadoNota | null)[]
  notas(): readonly NotaEsperada[]
  terminado(): boolean
  /** Puntuación (R-PUNT); solo tiene sentido al terminar. */
  puntuacion(): Puntuacion
  readonly ventanas: VentanasRitmo
  readonly ritmoPuntuado: boolean
}

/** Una nota esperada candidata a recibir lo que ha sonado: su altura, su desfase y si sigue pendiente. */
export interface Candidata {
  midi: number
  desfaseMs: number
  pendiente: boolean
}

/**
 * A qué nota esperada se asigna lo que ha sonado (índice, o -1 si a ninguna), entre las pendientes cuya ventana de
 * tolerancia lo contiene. Si las ventanas se solapan (notas rápidas), la más cercana podría robarle el sitio a la
 * siguiente; por eso (decisión propia, business-logic no lo fija):
 * 1. gana la de la misma altura más cercana en el tiempo (lo que se quería tocar);
 * 2. si ninguna tiene esa altura, la primera pendiente (la nota que tocaba y se ha fallado).
 */
export function indiceDeAsignacion(candidatas: readonly Candidata[], midi: number, toleranciaMs: number): number {
  const enVentana = candidatas.map((c, i) => ({ ...c, i })).filter((c) => c.pendiente && Math.abs(c.desfaseMs) <= toleranciaMs)
  const mismaAltura = enVentana.filter((c) => c.midi === midi).sort((a, b) => Math.abs(a.desfaseMs) - Math.abs(b.desfaseMs))
  return (mismaAltura[0] ?? enVentana[0])?.i ?? -1
}

export function crearMotorActuacion(lista: ListaNotas, inicioS: number, { grado, retardoMs }: OpcionesActuacion): MotorActuacion {
  if (!listaValida(lista)) throw new RangeError('Lista de notas no válida')
  const ppm = lista.tempo[0]!.ppm
  if (!Number.isFinite(inicioS)) throw new RangeError(`Instante de inicio no válido: ${inicioS}`)
  // Un retardo fuera del rango que puede dar una calibración (base corrupta) cuenta como sin calibrar.
  const ritmoPuntuado = retardoMs !== null && Number.isFinite(retardoMs) && retardoMs >= 0 && retardoMs <= RETARDO_MAXIMO_MS
  const retardoS = ritmoPuntuado ? retardoMs / MS_POR_S : 0
  const ventanas = ventanasRitmo(ppm, grado)
  const toleranciaS = ventanas.toleranciaMs / MS_POR_S
  const notas = [...lista.notas].sort((a, b) => a.inicio - b.inicio || a.i - b.i)
  const pulsoS = S_POR_MINUTO / ppm
  const pulsoInicial = (notas[0]?.inicio ?? 0) - PULSOS_PREPARACION
  const instantesS = notas.map((nota) => inicioS + (nota.inicio - pulsoInicial) * pulsoS)
  const resultados: (ResultadoNota | null)[] = notas.map(() => null)

  return {
    ventanas,
    ritmoPuntuado,
    posicion: (ahoraS) => pulsoInicial + Math.max(0, ahoraS - inicioS) / pulsoS,
    oir(nota) {
      if (!Number.isFinite(nota.instanteS) || !Number.isInteger(nota.midi)) return
      const tocadaS = nota.instanteS - retardoS
      // El desfase se calcula una sola vez, en ms: la ventana y la evaluación usan el mismo número.
      const candidatas = notas.map((esperada, i) => ({ midi: esperada.midi, desfaseMs: (tocadaS - instantesS[i]!) * MS_POR_S, pendiente: resultados[i] === null }))
      const indice = indiceDeAsignacion(candidatas, nota.midi, ventanas.toleranciaMs)
      const esperada = notas[indice]
      if (!esperada) return
      resultados[indice] = evaluarNota(esperada.midi, { midi: nota.midi, desfaseMs: candidatas[indice]!.desfaseMs }, ventanas)
    },
    cerrarHasta(ahoraS) {
      if (!Number.isFinite(ahoraS)) return
      notas.forEach((esperada, indice) => {
        if (resultados[indice] === null && ahoraS - retardoS > instantesS[indice]! + toleranciaS + MARGEN_ESCUCHA_S) {
          resultados[indice] = evaluarNota(esperada.midi, null, ventanas)
        }
      })
    },
    resultados: () => [...resultados],
    notas: () => [...notas],
    terminado: () => resultados.every((resultado) => resultado !== null),
    puntuacion: () => puntuar(resultados.map((resultado) => resultado ?? { tono: 'noTocada', ritmo: 'noTocada' }), ritmoPuntuado),
  }
}
