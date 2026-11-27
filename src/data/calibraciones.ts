import { DISPERSION_MAXIMA_MS, RETARDO_MAXIMO_MS, type ResultadoCalibracion } from '../audio/calibracion/calibracion.ts'
import type { BaseSolfa } from './base.ts'
import type { Calibracion } from './esquema.ts'

/**
 * Calibraciones guardadas (R-CAL-2): una por dispositivo y equipo de audio. Cómo se identifican el dispositivo y el
 * equipo de audio lo decide la captura del micrófono (V1.22); aquí solo se guardan y se leen.
 */

/** Longitud máxima de los identificadores de dispositivo y equipo de audio (son clave de la tabla). */
export const LONGITUD_MAXIMA_ID = 256

function esId(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= LONGITUD_MAXIMA_ID
}

function esValida(calibracion: Calibracion | undefined): calibracion is Calibracion {
  return (
    calibracion !== undefined &&
    esId(calibracion.dispositivo) &&
    esId(calibracion.equipoAudio) &&
    typeof calibracion.fecha === 'string' &&
    Number.isFinite(calibracion.retardoMs) &&
    calibracion.retardoMs >= 0 &&
    calibracion.retardoMs <= RETARDO_MAXIMO_MS &&
    Number.isFinite(calibracion.dispersionMs) &&
    calibracion.dispersionMs >= 0 &&
    calibracion.dispersionMs <= DISPERSION_MAXIMA_MS
  )
}

/** La calibración guardada de ese dispositivo y equipo, o `undefined` si no hay o lo guardado no es válido. */
export async function leerCalibracion(base: BaseSolfa, dispositivo: string, equipoAudio: string): Promise<Calibracion | undefined> {
  const guardada = await base.calibraciones.get([dispositivo, equipoAudio])
  if (!esValida(guardada)) return undefined
  const { retardoMs, dispersionMs, fecha } = guardada
  return { dispositivo, equipoAudio, retardoMs, dispersionMs, fecha }
}

/** Guarda una calibración válida (sustituye la anterior de ese dispositivo y equipo); una no válida es un error. */
export async function guardarCalibracion(
  base: BaseSolfa,
  dispositivo: string,
  equipoAudio: string,
  resultado: ResultadoCalibracion,
  fecha: Date = new Date(),
): Promise<Calibracion> {
  if (!resultado.valida) throw new RangeError('Solo se guarda una calibración válida (R-CAL-3)')
  const calibracion: Calibracion = {
    dispositivo,
    equipoAudio,
    retardoMs: resultado.retardoMs,
    dispersionMs: resultado.dispersionMs,
    fecha: fecha.toISOString(),
  }
  if (!esValida(calibracion)) throw new RangeError('Identificador, retardo o dispersión no válidos')
  await base.calibraciones.put(calibracion)
  return calibracion
}
