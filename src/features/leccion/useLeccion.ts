import { useLiveQuery } from 'dexie-react-hooks'
import { useBase } from '../../data/BaseContexto.tsx'
import type { ListaNotas, ProgresoElemento } from '../../data/esquema.ts'
import type { LeccionEnTemario } from '../temario/resumen.ts'
import { useTemario } from '../temario/useTemario.ts'

export interface DatosLeccion {
  fila: LeccionEnTemario
  total: number
  listas: ListaNotas[]
  progreso: Map<string, ProgresoElemento>
}

/** Lección con su estado en el temario, sus listas de notas y el progreso de sus ejercicios; `null` si no existe. */
export function useLeccion(id: string): DatosLeccion | null | undefined {
  const base = useBase()
  const temario = useTemario('gtr', 1)
  const fila = temario?.lecciones.find((l) => l.leccion.id === id)
  const elementos = fila?.leccion.elementos
  const detalle = useLiveQuery(async () => {
    if (!elementos) return undefined
    const [listas, progreso] = await Promise.all([base.listasNotas.bulkGet(elementos), base.progresoElementos.bulkGet(elementos)])
    return {
      listas: listas.filter((lista): lista is ListaNotas => lista !== undefined),
      progreso: new Map(progreso.filter((p): p is ProgresoElemento => p !== undefined).map((p) => [p.elemento, p])),
    }
  }, [base, elementos?.join()])

  if (temario === undefined) return undefined
  if (!fila) return null
  if (!detalle) return undefined
  return { fila, total: temario.lecciones.length, ...detalle }
}
