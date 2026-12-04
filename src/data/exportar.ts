import { descargarEnNavegador, type DescargarArchivo } from '../comun/descarga.ts'
import type { BaseSolfa } from './base.ts'
import { idDispositivo } from './dispositivo.ts'
import type {
  Ajuste,
  Calibracion,
  DetalleIntento,
  EstadisticaDia,
  Intento,
  ProgresoElemento,
  ProgresoLeccion,
  PuntoDebil,
} from './esquema.ts'

/** Marca del archivo de exportación (domain-model §7); V3.11 la comprueba al importar. */
export const FORMATO_EXPORTACION = 'solfa-exportacion'
/** Versión del formato: cada cambio lleva su conversión para leer las antiguas. */
export const VERSION_EXPORTACION = 1

/** Todo el progreso local en el formato `solfa-exportacion` v1. `ajustes` son las filas, con `cambiadoEn` (V3-D16). */
export interface Exportacion {
  formato: typeof FORMATO_EXPORTACION
  version: typeof VERSION_EXPORTACION
  exportado: string
  dispositivo: string
  ajustes: Ajuste[]
  calibraciones: Calibracion[]
  progresoElementos: ProgresoElemento[]
  progresoLecciones: ProgresoLeccion[]
  estadisticasDia: EstadisticaDia[]
  puntosDebiles: PuntoDebil[]
  intentos: Intento[]
  detalleIntentos: DetalleIntento[]
}

const DIGITOS_FECHA = 2

function conCeros(numero: number): string {
  return String(numero).padStart(DIGITOS_FECHA, '0')
}

/** Lee todo el progreso en una sola transacción de solo lectura; no toca el DOM. Sin catálogo, `puntosDebilesOtros` ni `sincronizacion` (V3-D17). */
export async function crearExportacion(base: BaseSolfa, ahora: Date): Promise<Exportacion> {
  // Fuera de la transacción de solo lectura: si aún no hay id, `idDispositivo` lo crea en la suya.
  const dispositivo = await idDispositivo(base)
  const tablas = {
    ajustes: base.ajustes,
    calibraciones: base.calibraciones,
    progresoElementos: base.progresoElementos,
    progresoLecciones: base.progresoLecciones,
    estadisticasDia: base.estadisticasDia,
    puntosDebiles: base.puntosDebiles,
    intentos: base.intentos,
    detalleIntentos: base.detalleIntentos,
  }
  return base.transaction('r', Object.values(tablas), async () => {
    const lecturas = await Promise.all(Object.entries(tablas).map(async ([nombre, tabla]) => [nombre, await tabla.toArray()] as const))
    return {
      formato: FORMATO_EXPORTACION,
      version: VERSION_EXPORTACION,
      exportado: ahora.toISOString(),
      dispositivo,
      ...(Object.fromEntries(lecturas) as Pick<Exportacion, keyof typeof tablas>),
    }
  })
}

/** `solfa-AAAA-MM-DD.json` con la fecha local (V3-D18). */
export function nombreArchivoExportacion(ahora: Date): string {
  return `solfa-${ahora.getFullYear()}-${conCeros(ahora.getMonth() + 1)}-${conCeros(ahora.getDate())}.json`
}

/** Crea la exportación y la descarga. Nunca registra el contenido. */
export async function exportarProgreso(
  base: BaseSolfa,
  ahora: Date = new Date(),
  descargar: DescargarArchivo = descargarEnNavegador,
): Promise<void> {
  const exportacion = await crearExportacion(base, ahora)
  descargar(nombreArchivoExportacion(ahora), JSON.stringify(exportacion, null, 2))
}
