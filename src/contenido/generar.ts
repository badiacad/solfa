import type { CambioCompas, Instrumento, ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { afinacionDe } from './afinacion.ts'

// Reexportada para quien ya la importa de aquí; la fuente es afinacion.ts.
export { AFINACION_ESTANDAR } from './afinacion.ts'

/** Una nota escrita a mano: cuerda, traste y duración en pulsos (1 = negra). */
export type NotaFuente = readonly [cuerda: number, traste: number, duracion: number]

/** Descripción compacta de un ejercicio de cuerda (fuente de V1 hasta que lleguen los MusicXML, V4). */
export interface EjercicioFuente {
  id: string
  ppm: number
  compas: Omit<CambioCompas, 'pulso'>
  notas: readonly NotaFuente[]
}

const PULSOS_POR_REDONDA = 4

/** Afinación del instrumento; el error lleva el id del ejercicio. */
function afinacionDeEjercicio(instrumento: Instrumento, id: string): readonly number[] {
  try {
    return afinacionDe(instrumento)
  } catch (error) {
    throw new Error(`${id}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Pulsos (negras) que dura un compás: 4/4 → 4; 6/8 → 3. */
export function pulsosPorCompas({ numerador, denominador }: EjercicioFuente['compas']): number {
  return (numerador * PULSOS_POR_REDONDA) / denominador
}

/**
 * Genera la lista de notas esperadas (M3) de un ejercicio de cuerda: calcula el MIDI con la afinación estándar
 * y el compás de cada nota. Las notas van seguidas, sin silencios. La lista resultante se revisa con
 * `revisarListaNotas`, que comprueba rangos de traste, duración y tempo.
 */
export function generarListaNotas(fuente: EjercicioFuente, instrumento: Instrumento): ListaNotas {
  const afinacion = afinacionDeEjercicio(instrumento, fuente.id)
  const pulsos = pulsosPorCompas(fuente.compas)
  if (!Number.isInteger(pulsos)) {
    throw new Error(`${fuente.id}: el compás ${fuente.compas.numerador}/${fuente.compas.denominador} no tiene un número entero de pulsos`)
  }

  const notas: NotaEsperada[] = []
  let inicio = 0
  for (const [i, [cuerda, traste, duracion]] of fuente.notas.entries()) {
    const alAire = afinacion[cuerda - 1]
    if (alAire === undefined) throw new Error(`${fuente.id}: la nota ${i} usa la cuerda ${cuerda}, que no existe`)
    notas.push({ i, midi: alAire + traste, inicio, duracion, compas: Math.floor(inicio / pulsos) + 1, cuerda, traste })
    inicio += duracion
  }

  return {
    id: fuente.id,
    tempo: [{ pulso: 0, ppm: fuente.ppm }],
    compas: [{ pulso: 0, numerador: fuente.compas.numerador, denominador: fuente.compas.denominador }],
    notas,
  }
}
