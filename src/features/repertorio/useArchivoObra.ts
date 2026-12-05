import { useLiveQuery } from 'dexie-react-hooks'
import { useRef } from 'react'
import { useBase } from '../../data/BaseContexto.tsx'

/** Centinela de una lectura de `archivos` que ha fallado: la ficha lo trata como aviso, no como caída de la app. */
export const ERROR_LECTURA = Symbol('error-lectura-archivo')

interface Lectura {
  huella: string
  contenido: ArrayBuffer
}

/**
 * Bytes del MusicXML de una obra: `undefined` mientras se leen, `null` si no tiene archivo guardado y `ERROR_LECTURA` si la lectura falla.
 * Mientras la huella no cambie devuelve siempre el mismo buffer, para no recargar la partitura en cada re-emisión de la consulta.
 */
export function useArchivoObra(archivoId: string | undefined): ArrayBuffer | null | undefined | typeof ERROR_LECTURA {
  const base = useBase()
  const ultima = useRef<Lectura | null>(null)
  const lectura = useLiveQuery(async (): Promise<Lectura | null | typeof ERROR_LECTURA> => {
    if (!archivoId) return null
    try {
      const archivo = await base.archivos.get(archivoId)
      return archivo ? { huella: archivo.huella, contenido: archivo.contenido } : null
    } catch {
      return ERROR_LECTURA
    }
  }, [base, archivoId])

  if (lectura === undefined || lectura === null || lectura === ERROR_LECTURA) return lectura
  if (ultima.current?.huella !== lectura.huella) ultima.current = lectura
  return ultima.current.contenido
}
