/**
 * Valores iniciales de las reglas de evaluación (docs/business-logic.md). Se ajustan al probar cada slice;
 * cualquier cambio se anota en el documento con su fecha. El código y los tests citan el identificador de la regla.
 */

/** Tramos de exigencia por grado (business-logic.md §1). */
export type Tramo = 'inicial' | 'medio' | 'avanzado'

/** Último grado de cada tramo (business-logic.md §1). */
const ULTIMO_GRADO_INICIAL = 2
const ULTIMO_GRADO_MEDIO = 5

export function tramoDeGrado(grado: number): Tramo {
  if (!Number.isInteger(grado) || grado < 1) throw new RangeError(`Grado no válido: ${grado}`)
  if (grado <= ULTIMO_GRADO_INICIAL) return 'inicial'
  if (grado <= ULTIMO_GRADO_MEDIO) return 'medio'
  return 'avanzado'
}

interface Ventana {
  readonly aTiempo: number
  readonly tolerancia: number
}

/** R-RITMO-2: ventanas como fracción del pulso. */
export const VENTANAS_RITMO: Readonly<Record<Tramo, Ventana>> = Object.freeze({
  inicial: Object.freeze({ aTiempo: 0.15, tolerancia: 0.5 }),
  medio: Object.freeze({ aTiempo: 0.1, tolerancia: 0.4 }),
  avanzado: Object.freeze({ aTiempo: 0.07, tolerancia: 0.3 }),
})

/** R-RITMO-3: límites de la ventana "a tiempo", en milisegundos. */
export const A_TIEMPO_MINIMO_MS = 40
export const A_TIEMPO_MAXIMO_MS = 150

/** R-NOTA-3: desviación media que dispara el aviso de instrumento desafinado, en cents. */
export const DESAFINACION_AVISO_CENTS = 20

/** R-PRAC-4: resumen del modo práctica. */
export const PRACTICA = Object.freeze({
  compasesDestacados: 3,
  fallosParaBajar: 0.2,
  bajada: 0.1,
  fallosParaSubir: 0.05,
  subida: 0.05,
})

/** R-PUNT-2: pesos de guitarra, bajo y piano (la voz llega en su slice). */
export const PESOS_INSTRUMENTO = Object.freeze({ notas: 0.6, ritmo: 0.4 })

/** R-PUNT-1: valor de ritmo de cada resultado. */
export const VALOR_RITMO = Object.freeze({ aTiempo: 1, desviada: 0.5, noTocada: 0 })

/** R-EST-1: puntuación mínima para cada estrella. */
export const UMBRALES_ESTRELLAS = Object.freeze([60, 80, 95] as const)

/** Estrellas posibles en un intento: una por umbral (R-EST-1). */
export const ESTRELLAS_MAXIMAS = UMBRALES_ESTRELLAS.length

/** R-PROG-2: objetivo por defecto de una lección, en estrellas. */
export const OBJETIVO_ESTRELLAS_POR_DEFECTO = 2
