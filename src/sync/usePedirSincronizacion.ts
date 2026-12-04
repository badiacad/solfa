import { useCallback, useEffect } from 'react'
import type { BaseSolfa } from '../data/base.ts'
import { useBase } from '../data/BaseContexto.tsx'
import { CLAVE_ESTADO_SINCRONIZACION } from '../data/esquema.ts'
import { useSincronizacionOpcional } from './SincronizacionContexto.tsx'

/**
 * Devuelve una función estable que pide sincronizar sin esperar ni bloquear. La agrupación (como mucho una
 * sincronización cada intervalo mínimo, sin perder la última) la hace el proveedor. Sin proveedor no hace nada.
 */
export function usePedirSincronizacion(): () => void {
  const pedir = useSincronizacionOpcional()?.pedirSincronizacion
  return useCallback(() => {
    void pedir?.().catch(() => undefined)
  }, [pedir])
}

async function hayPendiente(base: BaseSolfa): Promise<boolean> {
  return (await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))?.pendiente === true
}

/** Al recuperar la conexión se pide una sincronización, pero solo si hay cambios pendientes (V3.8). */
export function useSincronizarAlVolverOnline(): void {
  const base = useBase()
  const pedir = usePedirSincronizacion()
  useEffect(() => {
    const alVolver = () => {
      hayPendiente(base).then(
        (pendiente) => {
          if (pendiente) pedir()
        },
        () => undefined,
      )
    }
    window.addEventListener('online', alVolver)
    return () => window.removeEventListener('online', alVolver)
  }, [base, pedir])
}
