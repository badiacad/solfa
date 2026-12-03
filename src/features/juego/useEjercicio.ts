import { useLiveQuery } from 'dexie-react-hooks'
import { useBase } from '../../data/BaseContexto.tsx'
import type { ListaNotas } from '../../data/esquema.ts'
import type { EstadoLeccion } from '../../evaluacion/progreso.ts'
import { listaValida } from '../../juego/listaValida.ts'
import { useTemario } from '../temario/useTemario.ts'

export interface DatosEjercicio {
  id: string
  leccion: string
  /** Número de la lección en el temario (1, 2, 3…). */
  numeroLeccion: number
  /** Posición del ejercicio en su lección (1, 2, 3…) y cuántos tiene. */
  numero: number
  total: number
  estadoLeccion: EstadoLeccion
  /** Objetivo de la lección en estrellas (R-PROG-2). */
  objetivo: number
  /** Siguiente ejercicio de la lección, si lo hay. */
  siguiente?: string
  lista: ListaNotas
  /** Solo si se toca desde la prueba de nivel: su id (para volver a ella y no bloquear por la lección). */
  pruebaId?: string
}

/**
 * Ejercicio de la vista de juego con su lección y su lista de notas; `null` si no existe en el temario o no tiene
 * una lista válida, `undefined` mientras se lee. El estado de la lección sirve para no dejar tocar uno bloqueado (R-PROG).
 * Con `pruebaId` (ejercicio tocado desde la prueba de nivel) se devuelve en los datos para no aplicar ese bloqueo,
 * pero solo si la prueba existe en la base y el ejercicio es de ella.
 */
export function useEjercicio(id: string, pruebaId?: string): DatosEjercicio | null | undefined {
  const base = useBase()
  const temario = useTemario()
  const lectura = useLiveQuery(async () => {
    const lista = (await base.listasNotas.get(id)) ?? null
    // El modo prueba solo vale si el ejercicio pertenece a la prueba guardada en la base.
    const prueba = pruebaId ? await base.pruebasNivel.get(pruebaId) : undefined
    return { lista, enPrueba: prueba?.elementos.includes(id) ?? false }
  }, [base, id, pruebaId])
  if (temario === undefined || lectura === undefined) return undefined
  const { lista, enPrueba } = lectura
  const fila = temario.lecciones.find((l) => l.leccion.elementos.includes(id))
  if (!fila || !lista || !listaValida(lista)) return null
  const numero = fila.leccion.elementos.indexOf(id) + 1
  return {
    id,
    leccion: fila.leccion.id,
    numeroLeccion: fila.leccion.orden,
    numero,
    total: fila.leccion.elementos.length,
    estadoLeccion: fila.estado,
    objetivo: fila.leccion.objetivoEstrellas,
    siguiente: fila.leccion.elementos[numero],
    lista,
    ...(pruebaId && enPrueba && { pruebaId }),
  }
}
