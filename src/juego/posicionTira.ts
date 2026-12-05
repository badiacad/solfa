/**
 * Tira de partitura de la vista de juego (V4.9): dónde está la partida sobre la partitura dibujada. Es solo lectura del
 * reloj de la partida (V4-D17): no toca la evaluación ni el reloj.
 */

/** Una nota de tu pista tal como la ha dibujado alphaTab. Unidades: pulsos de negra (inicio, fin) y píxeles (x, izquierda, ancho). */
export interface MarcaTira {
  /** Pulso en que empieza la nota (como la lista de notas). */
  inicio: number
  /** Pulso en que acaba (inicio más su duración). */
  fin: number
  /** Centro de la nota en la partitura dibujada. */
  x: number
  /** Borde izquierdo y ancho de lo que ocupa la nota, para resaltarla. */
  izquierda: number
  ancho: number
}

export interface PosicionTira {
  /** La nota resaltada en las marcas; `null` si aún no empieza la primera, o en un silencio o tras la última. */
  indice: number | null
  /** Posición horizontal (px) a mantener a la vista: avanza de una nota a la siguiente con el pulso. */
  x: number
}

/** Margen para que un pulso que llega con un resto de coma flotante no se quede una nota atrás. */
const TOLERANCIA_PULSO = 1e-6

/**
 * Traduce el pulso de la partida a la nota de la tira y su posición. `marcas` va ordenado por `inicio`. Antes de la
 * primera nota (también con pulsos de preparación, negativos, o sin pulso porque la partida no ha empezado) no hay nota resaltada y la tira muestra el principio.
 */
export function posicionTira(marcas: readonly MarcaTira[], pulso: number | null): PosicionTira {
  const primera = marcas[0]
  if (!primera || pulso === null || !Number.isFinite(pulso)) return { indice: null, x: primera?.x ?? 0 }
  const alcanzadas = pulso + TOLERANCIA_PULSO
  const indice = marcas.findLastIndex((marca) => marca.inicio <= alcanzadas)
  const actual = marcas[indice]
  if (!actual) return { indice: null, x: primera.x }
  const siguiente = marcas[indice + 1]
  const enSilencio = pulso >= actual.fin
  const resaltada = enSilencio ? null : indice
  if (!siguiente) return { indice: resaltada, x: actual.x }
  const avance = Math.min(1, (pulso - actual.inicio) / (siguiente.inicio - actual.inicio))
  return { indice: resaltada, x: actual.x + (siguiente.x - actual.x) * avance }
}
