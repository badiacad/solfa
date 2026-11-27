/**
 * Calibración del retardo (R-CAL, L4): el usuario da una palmada (o toca) con cada clic; el retardo del dispositivo
 * es la mediana de lo que tarda en oírse cada palmada respecto a su clic.
 */

/** R-CAL-3: clics de la calibración (valor inicial). */
export const CLICS_CALIBRACION = 8
/** R-CAL-3: dispersión máxima aceptada (valor inicial). */
export const DISPERSION_MAXIMA_MS = 30
/** Una palmada cuenta para un clic si llega como mucho este tiempo después (los retardos reales rondan 50–300 ms). */
export const RETARDO_MAXIMO_MS = 500
/** Fracción de clics que deben tener su palmada para dar la calibración por buena. */
const FRACCION_PARES_MINIMOS = 0.75
export const PARES_MINIMOS = Math.ceil(CLICS_CALIBRACION * FRACCION_PARES_MINIMOS)

export const MS_POR_S = 1000
const S_POR_MINUTO = 60

export interface ResultadoCalibracion {
  retardoMs: number
  /** Desviación absoluta mediana de los retardos (decisión: medida robusta, R-CAL-3 no la fija). */
  dispersionMs: number
  pares: number
  valida: boolean
  motivo?: 'pocasPalmadas' | 'irregular'
}

function mediana(valores: readonly number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b)
  const mitad = Math.floor(ordenados.length / 2)
  return ordenados.length % 2 ? ordenados[mitad]! : (ordenados[mitad - 1]! + ordenados[mitad]!) / 2
}

function ordenados(instantes: readonly number[]): number[] {
  return instantes.filter(Number.isFinite).sort((a, b) => a - b)
}

/**
 * Para cada clic, el retardo hasta la primera palmada que llega después (sin reutilizar palmadas). Las palmadas
 * sobrantes antes del clic siguiente (un ataque doble) se descartan. Los instantes no finitos se ignoran.
 */
export function emparejar(clicsS: readonly number[], ataquesS: readonly number[]): number[] {
  const libres = ordenados(ataquesS)
  const retardos: number[] = []
  for (const clic of ordenados(clicsS)) {
    const indice = libres.findIndex((ataque) => ataque >= clic && (ataque - clic) * MS_POR_S <= RETARDO_MAXIMO_MS)
    if (indice === -1) continue
    retardos.push((libres[indice]! - clic) * MS_POR_S)
    libres.splice(0, indice + 1)
  }
  return retardos
}

/** R-CAL-3: calcula el retardo y si la calibración vale o hay que repetirla. */
export function calcularCalibracion(clicsS: readonly number[], ataquesS: readonly number[]): ResultadoCalibracion {
  const retardos = emparejar(clicsS, ataquesS)
  if (retardos.length < PARES_MINIMOS) {
    return { retardoMs: 0, dispersionMs: 0, pares: retardos.length, valida: false, motivo: 'pocasPalmadas' }
  }
  const retardoMs = mediana(retardos)
  const dispersionMs = mediana(retardos.map((retardo) => Math.abs(retardo - retardoMs)))
  const valida = dispersionMs <= DISPERSION_MAXIMA_MS
  return { retardoMs, dispersionMs, pares: retardos.length, valida, ...(valida ? {} : { motivo: 'irregular' as const }) }
}

/** Instantes (s) de los clics de calibración, uno por pulso a partir de `inicioS`. */
export function instantesDeClics(inicioS: number, ppm: number, clics: number = CLICS_CALIBRACION): number[] {
  if (!Number.isFinite(ppm) || ppm <= 0) throw new RangeError(`Tempo no válido: ${ppm}`)
  const pulsoS = S_POR_MINUTO / ppm
  return Array.from({ length: clics }, (_, i) => inicioS + i * pulsoS)
}
