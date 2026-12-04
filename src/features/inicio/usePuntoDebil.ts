import { useLiveQuery } from 'dexie-react-hooks'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import type { BaseSolfa } from '../../data/base.ts'
import type { PuntoDebil } from '../../data/esquema.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { puntoDebilPrincipal, type PuntoDebilPrincipal } from './puntoDebil.ts'

/** Puntos débiles del instrumento: los propios y los de otros dispositivos (sin el propio, que ya está en los propios). */
async function leerPuntosDelInstrumento(base: BaseSolfa, instrumento: string): Promise<PuntoDebil[]> {
  const propios = await base.puntosDebiles.where('instrumento').equals(instrumento).toArray()
  try {
    // Solo lectura: dentro de una liveQuery no se puede crear el id (idDispositivo escribe). Sin id aún, no hay filas propias.
    const [propio, deOtros] = await Promise.all([
      base.dispositivo.toCollection().first(),
      base.puntosDebilesOtros.where('instrumento').equals(instrumento).toArray(),
    ])
    return [...propios, ...deOtros.filter((punto) => punto.dispositivo !== propio?.id)]
  } catch (error) {
    console.error('No se han podido leer los puntos débiles de otros dispositivos', error)
    return propios
  }
}

/**
 * Punto débil principal del instrumento entre los propios y los de otros dispositivos (M6), en vivo.
 * `undefined` si no hay o mientras se lee; si falla la lectura de los propios, se registra el error y no hay punto.
 */
export function usePuntoDebil(): PuntoDebilPrincipal | undefined {
  const base = useBase()
  return useLiveQuery(async () => {
    const afinacion = AFINACION_ESTANDAR[INSTRUMENTO_ACTUAL]
    if (!afinacion) return undefined
    let puntos: PuntoDebil[]
    try {
      puntos = await leerPuntosDelInstrumento(base, INSTRUMENTO_ACTUAL)
    } catch (error) {
      console.error('No se han podido leer los puntos débiles', error)
      return undefined
    }
    return puntoDebilPrincipal(puntos, afinacion)
  }, [base])
}
