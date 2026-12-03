import { useLiveQuery } from 'dexie-react-hooks'
import { useBase } from '../../data/BaseContexto.tsx'
import type { ProgresoElemento, PruebaNivel } from '../../data/esquema.ts'
import { leccionSuperada, objetivoValido } from '../../evaluacion/progreso.ts'
import { useTemario } from '../temario/useTemario.ts'

export interface EjercicioDePrueba {
  id: string
  /** Lección a la que pertenece el ejercicio: de ella salen su nombre y su número. */
  leccion: string
}

export interface DatosPrueba {
  prueba: PruebaNivel
  ejercicios: EjercicioDePrueba[]
  progreso: Map<string, ProgresoElemento>
  /** Todos los ejercicios de la prueba llegan al objetivo en estrellas. */
  conseguida: boolean
}

/** Prueba de nivel con el progreso de sus ejercicios; `null` si no existe, `undefined` mientras se lee. */
export function usePrueba(id: string): DatosPrueba | null | undefined {
  const base = useBase()
  const temario = useTemario()
  const detalle = useLiveQuery(async () => {
    const prueba = await base.pruebasNivel.get(id)
    if (!prueba) return null
    const progresos = await base.progresoElementos.bulkGet(prueba.elementos)
    return { prueba, progreso: new Map(progresos.filter((p): p is ProgresoElemento => p !== undefined).map((p) => [p.elemento, p])) }
  }, [base, id])

  if (temario === undefined || detalle === undefined) return undefined
  if (detalle === null) return null
  const { prueba, progreso } = detalle
  const ejercicios = prueba.elementos.map((ejercicio) => ({
    id: ejercicio,
    leccion: temario.lecciones.find((fila) => fila.leccion.elementos.includes(ejercicio))?.leccion.id ?? '',
  }))
  const conseguida =
    objetivoValido(prueba.objetivoEstrellas) &&
    leccionSuperada(prueba.objetivoEstrellas, prueba.elementos.map((ejercicio) => progreso.get(ejercicio)?.mejoresEstrellas))
  return { prueba, ejercicios, progreso, conseguida }
}
