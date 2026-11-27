import { PORCENTAJE } from '../comun/numeros.ts'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { evaluarTono, type ResultadoTono } from '../evaluacion/nota.ts'
import type { FalloPractica } from '../evaluacion/practica.ts'
import type { NotaOida } from './escucha.ts'

/**
 * Motor del modo práctica (R-PRAC-1, R-PRAC-3): la pista avanza al tempo elegido y se para en la nota esperada
 * hasta que suena la correcta. El ritmo no se exige: la nota correcta vale aunque llegue antes que la pista.
 * Cada nota equivocada se guarda como fallo, con su tipo y su compás.
 */

/** Decisión propia (ui.md: tempo − / + en porcentaje): pasos del 5 %, entre el 10 % y el 100 % del original. */
export const PASO_TEMPO = 5
export const TEMPO_MINIMO = 10
export const TEMPO_MAXIMO = 100
/** Pulsos que recorre la pista antes de la primera nota, para verla llegar. */
export const PULSOS_PREPARACION = 2

/** Tope de fallos guardados en una práctica: de sobra para un ejercicio, y la lista no crece sin fin con ruido. */
export const FALLOS_MAXIMOS = 1000

const S_POR_MINUTO = 60

export interface UltimaOida {
  midi: number
  resultado: ResultadoTono
  /** Nota que se esperaba cuando sonó. */
  esperada: NotaEsperada
}

export interface MotorPractica {
  /** Posición de la pista (pulsos) en ese instante: nunca pasa de la nota esperada, ni del final al terminar. */
  posicion(ahoraS: number): number
  esperada(): NotaEsperada | null
  terminado(): boolean
  /** Una nota oída: si es la esperada, la pista sigue; si no, se guarda el fallo. */
  oir(nota: NotaOida): ResultadoTono | null
  ultimaOida(): UltimaOida | null
  fallos(): readonly FalloPractica[]
  tempoPorcentaje(): number
  /** Sube o baja el tempo un paso, sin saltos en la posición. */
  cambiarTempo(pasos: number, ahoraS: number): void
  /** Pausa: la pista se queda donde está hasta reanudar. */
  pausar(ahoraS: number): void
  reanudar(ahoraS: number): void
  pausado(): boolean
}

function limitarTempo(porcentaje: number): number {
  if (!Number.isFinite(porcentaje)) return TEMPO_MAXIMO
  // Siempre en la rejilla de pasos: con un 87 % inicial, los pasos no darían 92, 97…
  const enRejilla = Math.round(porcentaje / PASO_TEMPO) * PASO_TEMPO
  return Math.min(TEMPO_MAXIMO, Math.max(TEMPO_MINIMO, enRejilla))
}

/**
 * `inicioS`: instante (reloj de audio) en que la pista empieza a moverse desde la preparación.
 * El tempo base es el primero de la lista (los ejercicios del grado 1 no cambian de tempo).
 */
export function crearMotorPractica(lista: ListaNotas, inicioS: number, tempoPorcentaje: number = TEMPO_MAXIMO): MotorPractica {
  const ppmOriginal = lista.tempo[0]?.ppm
  if (ppmOriginal === undefined || !Number.isFinite(ppmOriginal) || ppmOriginal <= 0) throw new RangeError('La lista de notas no tiene tempo')
  if (!Number.isFinite(inicioS)) throw new RangeError(`Instante de inicio no válido: ${inicioS}`)
  const malFormada = lista.notas.find((nota) => !Number.isInteger(nota.midi) || !Number.isFinite(nota.inicio) || !Number.isFinite(nota.duracion))
  if (malFormada) throw new RangeError(`Nota mal formada en la lista: ${malFormada.i}`)
  const notas = [...lista.notas].sort((a, b) => a.inicio - b.inicio || a.i - b.i)
  let indice = 0
  let porcentaje = limitarTempo(tempoPorcentaje)
  // Tramo actual de la pista: desde `basePulsos` en `baseS`, al tempo actual.
  let basePulsos = (notas[0]?.inicio ?? 0) - PULSOS_PREPARACION
  let baseS = inicioS
  let ultimaOida: UltimaOida | null = null
  const fallos: FalloPractica[] = []

  const pulsosPorS = () => (ppmOriginal * porcentaje) / PORCENTAJE / S_POR_MINUTO
  const ultima = notas.at(-1)
  const finPulsos = ultima ? ultima.inicio + ultima.duracion : 0
  let enPausa = false
  const posicion = (ahoraS: number) => {
    const libre = enPausa ? basePulsos : basePulsos + Math.max(0, ahoraS - baseS) * pulsosPorS()
    return Math.min(libre, notas[indice]?.inicio ?? finPulsos)
  }
  const fijarBase = (ahoraS: number) => {
    basePulsos = posicion(ahoraS)
    baseS = ahoraS
  }

  return {
    posicion,
    esperada: () => notas[indice] ?? null,
    terminado: () => indice >= notas.length,
    oir(nota) {
      const esperada = notas[indice]
      if (!esperada || !Number.isFinite(nota.instanteS)) return null
      const resultado = evaluarTono(esperada.midi, nota.midi)
      ultimaOida = { midi: nota.midi, resultado, esperada }
      if (resultado === 'correcta') {
        // La pista sigue desde donde está (si la nota llegó antes, sin saltar hasta ella).
        fijarBase(Math.max(nota.instanteS, baseS))
        indice += 1
      } else {
        if (fallos.length < FALLOS_MAXIMOS) fallos.push({
            i: esperada.i,
            compas: esperada.compas,
            tipo: resultado,
            midiEsperado: esperada.midi,
            midiOido: nota.midi,
            ...(esperada.traste !== undefined && { trasteEsperado: esperada.traste }),
          })
      }
      return resultado
    },
    ultimaOida: () => ultimaOida,
    fallos: () => [...fallos],
    tempoPorcentaje: () => porcentaje,
    pausar(ahoraS) {
      if (enPausa || !Number.isFinite(ahoraS)) return
      fijarBase(ahoraS)
      enPausa = true
    },
    reanudar(ahoraS) {
      if (!enPausa || !Number.isFinite(ahoraS)) return
      baseS = ahoraS
      enPausa = false
    },
    pausado: () => enPausa,
    cambiarTempo(pasos, ahoraS) {
      if (!Number.isFinite(pasos) || !Number.isFinite(ahoraS)) return
      fijarBase(ahoraS)
      porcentaje = limitarTempo(porcentaje + pasos * PASO_TEMPO)
    },
  }
}
