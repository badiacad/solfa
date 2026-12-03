import type { BaseSolfa } from './base.ts'

/**
 * Minutos de práctica por día y dispositivo (R-STAT-1, R-STAT-2).
 * Límites conocidos: no se descuentan las pausas ni se cuentan los ejercicios abandonados (no se guardan);
 * un intento que empieza antes de medianoche cuenta entero en el día en que empezó.
 */

const MS_POR_MINUTO = 60_000

function conDosCifras(n: number): string {
  return String(n).padStart(2, '0')
}

/** Día `AAAA-MM-DD` con la hora del dispositivo (no UTC): el día cambia a medianoche local (R-STAT-2). */
export function fechaLocal(fecha: Date): string {
  return `${fecha.getFullYear()}-${conDosCifras(fecha.getMonth() + 1)}-${conDosCifras(fecha.getDate())}`
}

export function minutosDe(duracionMs: number): number {
  return duracionMs / MS_POR_MINUTO
}

/**
 * Suma `minutos` al día y dispositivo (crea la fila si no existe). Solo escribe: ha de llamarse dentro de la
 * transacción que incluya `estadisticasDia`, si se quiere atomicidad con otros guardados.
 */
export async function sumarMinutos(base: BaseSolfa, fecha: string, dispositivo: string, minutos: number): Promise<void> {
  const previo = await base.estadisticasDia.get([fecha, dispositivo])
  const anteriores = Number.isFinite(previo?.minutos) ? (previo?.minutos ?? 0) : 0
  await base.estadisticasDia.put({ fecha, dispositivo, minutos: anteriores + minutos })
}
