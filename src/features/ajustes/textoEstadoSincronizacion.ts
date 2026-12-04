import type { EstadoSincronizacion } from '../../data/esquema.ts'
import type { EstadoSesion, SituacionSincronizacion } from '../../sync/SincronizacionContexto.tsx'

/** Qué decir de la sincronización: la clave del texto, sus valores y si es un aviso (error). */
export interface TextoSincronizacion {
  clave: string
  valores?: { hora: string } | { fecha: string }
  aviso: boolean
}

const SIN_CUENTA = new Set<EstadoSesion['fase']>(['fuera', 'sinConfigurar', 'noDisponible'])

const texto = (clave: string, aviso = false): TextoSincronizacion => ({ clave, aviso })

function mismoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** «Sincronizado» con la hora si fue hoy y con el día y el mes (y el año si es de otro año) si no (zona horaria del dispositivo). */
function textoSincronizado(iso: string, ahora: Date, idioma: string): TextoSincronizacion | undefined {
  const cuando = new Date(iso)
  if (Number.isNaN(cuando.getTime())) return undefined
  if (mismoDia(cuando, ahora)) {
    const hora = new Intl.DateTimeFormat(idioma, { hour: '2-digit', minute: '2-digit' }).format(cuando)
    return { clave: 'ajustes.sincronizacionEstado.sincronizadoHoy', valores: { hora }, aviso: false }
  }
  const opciones: Intl.DateTimeFormatOptions =
    cuando.getFullYear() === ahora.getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }
  const fecha = new Intl.DateTimeFormat(idioma, opciones).format(cuando)
  return { clave: 'ajustes.sincronizacionEstado.sincronizadoOtroDia', valores: { fecha }, aviso: false }
}

/**
 * Único estado que se enseña en la fila de sincronización de Ajustes (V3-D15), por prioridad: sin cuenta,
 * sincronizando, último error, cambios pendientes, última sincronización y, si nada, «aún no».
 * Con la sesión aún cargando (y sin sincronizar) no afirma nada (`undefined`).
 * Del error solo se usa su código cerrado, nunca un mensaje.
 */
export function textoEstadoSincronizacion(
  sesion: EstadoSesion,
  situacion: SituacionSincronizacion,
  fila: EstadoSincronizacion | null | undefined,
  ahora: Date,
  idioma: string,
): TextoSincronizacion | undefined {
  if (SIN_CUENTA.has(sesion.fase)) return texto('ajustes.sincronizacionEstado.sinCuenta')
  if (sesion.fase === 'cargando' && situacion.fase !== 'sincronizando') return undefined
  if (situacion.fase === 'sincronizando') return texto('ajustes.sincronizacionEstado.sincronizando')
  if (fila?.ultimoError !== undefined) return texto(`ajustes.sincronizacionEstado.error.${fila.ultimoError}`, true)
  if (fila?.pendiente) return texto('ajustes.sincronizacionEstado.pendiente')
  if (fila?.ultimaSincronizacion !== undefined) {
    const sincronizado = textoSincronizado(fila.ultimaSincronizacion, ahora, idioma)
    if (sincronizado) return sincronizado
  }
  return texto('ajustes.sincronizacionEstado.aunNo')
}
