import { fechaLocal } from '../../data/estadisticas.ts'

export interface FilaMinutos {
  /** `AAAA-MM-DD` con la hora del dispositivo. */
  fecha: string
  minutos: number
}

/** Minutos por día (todos los dispositivos sumados). */
export function minutosPorDia(filas: readonly FilaMinutos[]): Map<string, number> {
  const porDia = new Map<string, number>()
  for (const fila of filas) {
    const minutos = Number.isFinite(fila.minutos) ? fila.minutos : 0
    porDia.set(fila.fecha, (porDia.get(fila.fecha) ?? 0) + minutos)
  }
  return porDia
}

function diaAnterior(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  return fechaLocal(new Date(anio, mes - 1, dia - 1))
}

/**
 * Días seguidos que llegan al objetivo (R-STAT-2). Decisiones:
 * - V2-D3: si hoy aún no llega, la racha cuenta hasta ayer y no se rompe; solo se corta al faltar un día entero.
 * - Se usa el objetivo actual para todos los días, aunque se haya cambiado después.
 * `hoy` es `AAAA-MM-DD`; no se lee el reloj aquí.
 */
export function racha(porDia: ReadonlyMap<string, number>, objetivo: number, hoy: string): number {
  if (!(objetivo > 0)) return 0
  const cumple = (fecha: string) => (porDia.get(fecha) ?? 0) >= objetivo
  let dia = cumple(hoy) ? hoy : diaAnterior(hoy)
  let dias = 0
  while (cumple(dia)) {
    dias += 1
    dia = diaAnterior(dia)
  }
  return dias
}
