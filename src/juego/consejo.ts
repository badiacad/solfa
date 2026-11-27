/**
 * Consejo de la tarjeta "Te espero" (maqueta `Juego-Practica`: "Ha sonado Fa: sube dos trastes"): qué hacer para
 * pasar de la nota que ha sonado a la esperada.
 * Decisión propia: se habla de trastes solo si la diferencia cabe en la misma posición de la mano (hasta 4); si es
 * la misma nota una octava arriba o abajo, se dice; si no, solo se dice qué ha sonado.
 */

/** Trastes que se pueden indicar sin cambiar de posición la mano. */
export const TRASTES_MAXIMOS_CONSEJO = 4
const SEMITONOS_POR_OCTAVA = 12

export type Consejo =
  | { tipo: 'subir' | 'bajar'; trastes: number }
  | { tipo: 'octavaMasAguda' | 'octavaMasGrave' }
  | { tipo: 'otra' }

export function consejoDe(midiEsperado: number, midiOido: number): Consejo {
  const diferencia = midiEsperado - midiOido
  if (Math.abs(diferencia) === SEMITONOS_POR_OCTAVA) return { tipo: diferencia > 0 ? 'octavaMasAguda' : 'octavaMasGrave' }
  if (diferencia !== 0 && Math.abs(diferencia) <= TRASTES_MAXIMOS_CONSEJO) return { tipo: diferencia > 0 ? 'subir' : 'bajar', trastes: Math.abs(diferencia) }
  return { tipo: 'otra' }
}
