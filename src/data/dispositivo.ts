import type { BaseSolfa } from './base.ts'

/**
 * Identificadores para guardar una calibración por dispositivo y equipo de audio (R-CAL-2, domain-model §4).
 * El dispositivo es un UUID aleatorio creado la primera vez. El equipo de audio es una huella corta del nombre del
 * micrófono, no su `deviceId` (identifica el hardware y sirve para rastrear): basta para distinguir el micrófono del
 * móvil de unos auriculares.
 */

/** Equipo de audio cuando el navegador no da el nombre del micrófono. */
export const EQUIPO_PREDETERMINADO = 'predeterminado'
/** Caracteres hexadecimales de la huella: 64 bits, de sobra para los pocos equipos de una persona. */
const LONGITUD_HUELLA = 16
const BASE_HEX = 16
const ANCHO_BYTE_HEX = 2

/** Identificador de este dispositivo; se crea la primera vez y después siempre es el mismo. */
export async function idDispositivo(base: BaseSolfa, crearId: () => string = () => crypto.randomUUID()): Promise<string> {
  return base.transaction('rw', base.dispositivo, async () => {
    const existente = await base.dispositivo.toCollection().first()
    if (existente) return existente.id
    const id = crearId()
    await base.dispositivo.add({ id })
    return id
  })
}

/** Equipo de audio a partir del nombre del micrófono (vacío → predeterminado). */
export async function idEquipoAudio(nombreMicrofono: string): Promise<string> {
  const nombre = nombreMicrofono.trim()
  // Sin contexto seguro (HTTP) no hay crypto.subtle; tampoco micrófono, pero se responde igual sin fallar.
  if (!nombre || !globalThis.crypto?.subtle) return EQUIPO_PREDETERMINADO
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nombre))
  const hex = Array.from(new Uint8Array(resumen), (byte) => byte.toString(BASE_HEX).padStart(ANCHO_BYTE_HEX, '0')).join('')
  return hex.slice(0, LONGITUD_HUELLA)
}
