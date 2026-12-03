import type { BaseSolfa } from './base.ts'
import { CLAVE_ESTADO_SINCRONIZACION, type EstadoSincronizacion } from './esquema.ts'

/**
 * Marca que hay cambios locales sin sincronizar (V3-D4). Debe llamarse dentro de la transacción `rw` de la
 * escritura, que incluya `sincronizacion`. Conserva la última sincronización y el último error.
 */
export async function marcarPendiente(base: BaseSolfa, ahora: Date): Promise<void> {
  const previo = await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
  const estado: EstadoSincronizacion = { ...previo, clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: true, cambiadoEn: ahora.toISOString() }
  await base.sincronizacion.put(estado)
}
