import type { ResultadoNota, ResultadoRitmo } from './nota.ts'
import { PESOS_INSTRUMENTO, UMBRALES_ESTRELLAS, VALOR_RITMO } from './reglas.ts'

/** Puntuación máxima de un intento (R-PUNT-2). */
export const PUNTUACION_MAXIMA = 100

export interface Puntuacion {
  /** De 0 a 100, entera (R-PUNT-2). */
  total: number
  /** Desglose por partes, de 0 a 100 (R-PUNT-3). */
  notas: number
  ritmo: number
  /** Falso si no había calibración válida: el ritmo no cuenta y la pantalla lo avisa (R-CAL-4). */
  ritmoPuntuado: boolean
  estrellas: number
}

/** R-PUNT-1: valor de ritmo de cada resultado. */
const VALOR_POR_RITMO: Readonly<Record<ResultadoRitmo, number>> = Object.freeze({
  aTiempo: VALOR_RITMO.aTiempo,
  adelantada: VALOR_RITMO.desviada,
  atrasada: VALOR_RITMO.desviada,
  noTocada: VALOR_RITMO.noTocada,
})

function esAcierto(nota: ResultadoNota): boolean {
  return nota.tono === 'correcta'
}

/** R-PUNT-4: el ritmo de una nota solo cuenta si su tono es correcto. Un ritmo desconocido vale 0. */
function valorRitmo(nota: ResultadoNota): number {
  if (!esAcierto(nota) || !Object.hasOwn(VALOR_POR_RITMO, nota.ritmo)) return VALOR_RITMO.noTocada
  return VALOR_POR_RITMO[nota.ritmo]
}

function media(valores: readonly number[]): number {
  return valores.length === 0 ? 0 : valores.reduce((suma, valor) => suma + valor, 0) / valores.length
}

/** R-EST-1: ★ desde 60, ★★ desde 80 y ★★★ desde 95. */
export function estrellasDe(total: number): number {
  return UMBRALES_ESTRELLAS.filter((umbral) => total >= umbral).length
}

/**
 * Puntuación del modo actuación en guitarra, bajo y piano (R-PUNT-1 a R-PUNT-4, R-EST-1).
 * Sin calibración válida (R-CAL-4) el ritmo no puntúa y su peso pasa a las notas, igual que la afinación
 * en estos instrumentos (L6). El total sale de las fracciones sin redondear; el desglose se muestra redondeado.
 */
export function puntuar(resultados: readonly ResultadoNota[], calibracionValida: boolean): Puntuacion {
  const notas = media(resultados.map((nota) => (esAcierto(nota) ? 1 : 0)))
  const ritmo = media(resultados.map(valorRitmo))
  const fraccion = calibracionValida ? PESOS_INSTRUMENTO.notas * notas + PESOS_INSTRUMENTO.ritmo * ritmo : notas
  const total = Math.min(PUNTUACION_MAXIMA, Math.max(0, Math.round(fraccion * PUNTUACION_MAXIMA)))
  return {
    total,
    notas: Math.round(notas * PUNTUACION_MAXIMA),
    ritmo: Math.round(ritmo * PUNTUACION_MAXIMA),
    ritmoPuntuado: calibracionValida,
    estrellas: estrellasDe(total),
  }
}
