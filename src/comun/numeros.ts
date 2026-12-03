/** Utilidades numéricas comunes al dominio y a las pantallas. */

/** Un porcentaje completo: el 100 %. */
export const PORCENTAJE = 100

/** Número finito dentro del rango (ambos extremos incluidos). */
export function enRango(valor: unknown, minimo: number, maximo: number): boolean {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo
}

/** Entero dentro del rango (ambos extremos incluidos). */
export function enteroEnRango(valor: unknown, minimo: number, maximo: number): boolean {
  return Number.isInteger(valor) && enRango(valor, minimo, maximo)
}
