import type { ResultadoNota } from '../evaluacion/nota.ts'

/**
 * Cómo se señala el resultado de cada nota en la vista de juego (ui.md §4.1): siempre color e icono, nunca solo
 * color. Sin calibración el ritmo no puntúa (R-CAL-4), así que una nota correcta se marca como acierto sin decir
 * si fue a tiempo.
 */
export type CategoriaResultado = 'aTiempo' | 'acierto' | 'adelantada' | 'atrasada' | 'fallo' | 'noTocada'

export function categoriaDe(resultado: ResultadoNota, ritmoPuntuado: boolean): CategoriaResultado {
  if (resultado.tono === 'noTocada') return 'noTocada'
  if (resultado.tono !== 'correcta') return 'fallo'
  if (!ritmoPuntuado) return 'acierto'
  if (resultado.ritmo === 'noTocada') return 'noTocada'
  return resultado.ritmo
}

/** Icono de cada categoría (ui.md §4.1): marca, flecha a la izquierda o a la derecha, aspa y círculo discontinuo. */
export const ICONO_CATEGORIA: Readonly<Record<CategoriaResultado, string>> = Object.freeze({
  aTiempo: '✓',
  acierto: '✓',
  adelantada: '←',
  atrasada: '→',
  fallo: '✕',
  noTocada: '◌',
})

/** Tono de color de cada categoría (ui.md §4.1); la pista y la leyenda lo traducen a su color. */
export type TonoCategoria = 'correcto' | 'aviso' | 'inactivo'
export const TONO_CATEGORIA: Readonly<Record<CategoriaResultado, TonoCategoria>> = Object.freeze({
  aTiempo: 'correcto',
  acierto: 'correcto',
  adelantada: 'aviso',
  atrasada: 'aviso',
  fallo: 'aviso',
  noTocada: 'inactivo',
})

/** Categorías que se explican en la leyenda, en el orden de la maqueta `Juego-Actuacion`. */
export const LEYENDA: readonly CategoriaResultado[] = ['aTiempo', 'adelantada', 'atrasada', 'fallo', 'noTocada']

/** Orden del recuento en la pantalla de resultado (maqueta `Resultado`). */
export const ORDEN_RECUENTO: readonly CategoriaResultado[] = ['aTiempo', 'acierto', 'atrasada', 'adelantada', 'fallo', 'noTocada']

/** Cuántas notas hay de cada categoría (pantalla de resultado, P8). */
export function recuento(categorias: Iterable<CategoriaResultado>): Record<CategoriaResultado, number> {
  const cuentas: Record<CategoriaResultado, number> = { aTiempo: 0, acierto: 0, adelantada: 0, atrasada: 0, fallo: 0, noTocada: 0 }
  for (const categoria of categorias) if (Object.hasOwn(cuentas, categoria)) cuentas[categoria] += 1
  return cuentas
}
