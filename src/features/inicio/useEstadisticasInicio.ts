import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useBase } from '../../data/BaseContexto.tsx'
import { fechaLocal } from '../../data/estadisticas.ts'
import type { FilaMinutos } from './racha.ts'

export interface EstadisticasInicio {
  /** Día de hoy (`AAAA-MM-DD`, hora del dispositivo). */
  hoy: string
  filas: readonly FilaMinutos[]
}

const relojReal = () => new Date()

/** Milisegundos hasta la siguiente medianoche local. */
function hastaMedianoche(ahora: Date): number {
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1).getTime() - ahora.getTime()
}

/**
 * Fecha de hoy. Se calcula en cada render con el reloj; el temporizador de medianoche y el regreso a la app
 * (`visibilitychange`) solo fuerzan un render nuevo.
 */
export function useHoy(reloj: () => Date = relojReal): string {
  const [vuelta, setVuelta] = useState(0)

  useEffect(() => {
    const temporizador = setTimeout(() => setVuelta((anterior) => anterior + 1), hastaMedianoche(reloj()))
    return () => clearTimeout(temporizador)
  }, [vuelta, reloj])

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') setVuelta((anterior) => anterior + 1)
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  }, [])

  return fechaLocal(reloj())
}

/**
 * Minutos de cada día y dispositivo, en vivo, junto con la fecha de hoy; `undefined` mientras se leen.
 * Si la lectura falla, se registra el error y no hay datos (el bloque no se muestra).
 */
export function useEstadisticasInicio(reloj?: () => Date): EstadisticasInicio | undefined {
  const base = useBase()
  const hoy = useHoy(reloj)
  const filas = useLiveQuery(async () => {
    try {
      return await base.estadisticasDia.toArray()
    } catch (error) {
      console.error('No se han podido leer las estadísticas de práctica', error)
      return undefined
    }
  }, [base])
  return filas ? { hoy, filas } : undefined
}
