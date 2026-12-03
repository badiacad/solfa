import { midiDeFrecuencia } from '../../evaluacion/nota.ts'

/**
 * Lectura del afinador (P3): a qué cuerda se compara la nota que suena y cuántos cents se desvía.
 * Las cuerdas se numeran como en la guitarra: la 1.ª es la más aguda.
 */

const CENTS_POR_SEMITONO = 100
/**
 * Decisión propia (business-logic no fija el afinador; anotada para su revisión): ±5 cents cuenta como afinada,
 * como en los afinadores habituales, y hasta 20 cents es "un poco" (el mismo margen que el aviso de R-NOTA-3).
 */
export const AFINADA_CENTS = 5
export const UN_POCO_CENTS = 20
/** La escala de la pantalla va de −50 a +50 cents (ui.md P3). */
export const ESCALA_CENTS = 50

export type Estado = 'afinada' | 'unPocoGrave' | 'graveBastante' | 'unPocoAguda' | 'agudaBastante'

export interface LecturaAfinador {
  /** Número de cuerda (1 = la más aguda). */
  cuerda: number
  midiObjetivo: number
  /** Desviación redondeada a cents; negativa si suena grave. */
  cents: number
  estado: Estado
}

export function estadoDeCents(cents: number): Estado {
  const distancia = Math.abs(cents)
  if (distancia <= AFINADA_CENTS) return 'afinada'
  if (cents < 0) return distancia <= UN_POCO_CENTS ? 'unPocoGrave' : 'graveBastante'
  return distancia <= UN_POCO_CENTS ? 'unPocoAguda' : 'agudaBastante'
}

/** Índice (0 = 1.ª cuerda) de la cuerda al aire más cercana a la altura dada; en un empate gana la más aguda. */
function cuerdaMasCercana(midi: number, afinacion: readonly number[]): number {
  let mejor = 0
  afinacion.forEach((objetivo, indice) => {
    if (Math.abs(midi - objetivo) < Math.abs(midi - afinacion[mejor]!)) mejor = indice
  })
  return mejor
}

/**
 * Lee una frecuencia. En modo automático (`cuerda` sin dar) la compara con la cuerda al aire más cercana;
 * en modo por cuerda, con la elegida. `null` si la frecuencia no es válida o la cuerda no existe.
 */
export function leerAfinador(hz: number, afinacion: readonly number[], cuerda?: number): LecturaAfinador | null {
  const midi = midiDeFrecuencia(hz)
  if (midi === null || afinacion.length === 0) return null
  const indice = cuerda === undefined ? cuerdaMasCercana(midi, afinacion) : cuerda - 1
  const midiObjetivo = afinacion[indice]
  if (midiObjetivo === undefined) return null
  const desviacion = (midi - midiObjetivo) * CENTS_POR_SEMITONO
  // Redondeo simétrico: −5,5 y +5,5 cents caen igual de lejos de afinada.
  const cents = Math.sign(desviacion) * Math.round(Math.abs(desviacion)) || 0
  return { cuerda: indice + 1, midiObjetivo, cents, estado: estadoDeCents(cents) }
}

/** Posición en la escala de −50 a +50 cents, de 0 a 1; lo que se sale queda en el borde. */
export function posicionEnEscala(cents: number): number {
  const acotado = Math.max(-ESCALA_CENTS, Math.min(ESCALA_CENTS, cents))
  return (acotado + ESCALA_CENTS) / (2 * ESCALA_CENTS)
}
