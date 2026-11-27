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
}

/**
 * Ejercicio de la vista de juego con su lección y su lista de notas; `null` si no existe en el temario o no tiene
 * una lista válida, `undefined` mientras se lee. El estado de la lección sirve para no dejar tocar uno bloqueado (R-PROG).
 */
export function useEjercicio(id: string): DatosEjercicio | null | undefined {
  const base = useBase()
  const temario = useTemario()
  const lista = useLiveQuery(async () => (await base.listasNotas.get(id)) ?? null, [base, id])
  if (temario === undefined || lista === undefined) return undefined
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
  }
}
