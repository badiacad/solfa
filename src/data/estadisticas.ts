import type { BaseSolfa } from './base.ts'

/**
 * Minutos de práctica por día y dispositivo (R-STAT-1, R-STAT-2).
 * Límites conocidos: no se descuentan las pausas ni se cuentan los ejercicios abandonados (no se guardan);
 * un intento que empieza antes de medianoche cuenta entero en el día en que empezó.
 */

const MS_POR_MINUTO = 60_000
/** Tope de minutos de un día y dispositivo (una práctica abierta toda la noche no pasa de aquí); lo comparte el validador de sync. */
export const MINUTOS_POR_DIA = 1440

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
 * Suma `minutos` al día y dispositivo (crea la fila si no existe). Lee y escribe `estadisticasDia` en su propia
 * transacción `rw`; si ya hay una abierta (la de `guardarIntento`), Dexie la une a ella y el guardado es atómico.
 */
export async function sumarMinutos(base: BaseSolfa, fecha: string, dispositivo: string, minutos: number): Promise<void> {
  await base.transaction('rw', base.estadisticasDia, async () => {
    const previo = await base.estadisticasDia.get([fecha, dispositivo])
    const anteriores = previo && Number.isFinite(previo.minutos) ? previo.minutos : 0
    // Las duraciones son milisegundos enteros: redondear a esa resolución evita el error de la suma en coma flotante.
    // El redondeo hacia abajo a minutos enteros se hace solo al mostrar.
    const total = Math.round((anteriores + minutos) * MS_POR_MINUTO) / MS_POR_MINUTO
    await base.estadisticasDia.put({ fecha, dispositivo, minutos: Math.min(total, MINUTOS_POR_DIA) })
  })
}
