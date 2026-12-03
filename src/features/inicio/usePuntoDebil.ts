import { useLiveQuery } from 'dexie-react-hooks'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import type { PuntoDebil } from '../../data/esquema.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { puntoDebilPrincipal, type PuntoDebilPrincipal } from './puntoDebil.ts'

/**
 * Punto débil principal del instrumento, en vivo; `undefined` si no hay o mientras se lee.
 * Si la lectura falla, se registra el error y no hay punto (la fila no se muestra).
 */
export function usePuntoDebil(): PuntoDebilPrincipal | undefined {
  const base = useBase()
  return useLiveQuery(async () => {
    const afinacion = AFINACION_ESTANDAR[INSTRUMENTO_ACTUAL]
    if (!afinacion) return undefined
    let puntos: PuntoDebil[]
    try {
      puntos = await base.puntosDebiles.where('instrumento').equals(INSTRUMENTO_ACTUAL).toArray()
    } catch (error) {
      console.error('No se han podido leer los puntos débiles', error)
      return undefined
    }
    return puntoDebilPrincipal(puntos, afinacion)
  }, [base])
}
