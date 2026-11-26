import { useLiveQuery } from 'dexie-react-hooks'
import { useBase } from '../../data/BaseContexto.tsx'
import { GRADO_ACTUAL, INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import type { Instrumento } from '../../data/esquema.ts'
import { resumirTemario, type ResumenTemario } from './resumen.ts'

/** Temario de un instrumento y grado con su progreso; se actualiza solo. `undefined` mientras se lee. */
export function useTemario(instrumento: Instrumento = INSTRUMENTO_ACTUAL, grado: number = GRADO_ACTUAL): ResumenTemario | undefined {
  const base = useBase()
  return useLiveQuery(async () => {
    const lecciones = await base.lecciones.where('[instrumento+grado]').equals([instrumento, grado]).toArray()
    const [progresoLecciones, progresoElementos] = await Promise.all([
      base.progresoLecciones.where('instrumento').equals(instrumento).toArray(),
      base.progresoElementos.where('instrumento').equals(instrumento).toArray(),
    ])
    return resumirTemario(lecciones, progresoLecciones, progresoElementos)
  }, [base, instrumento, grado])
}
