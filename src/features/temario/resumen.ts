import type { Leccion, ProgresoElemento, ProgresoLeccion } from '../../data/esquema.ts'
import { estadosLecciones, type EstadoLeccion } from '../../evaluacion/progreso.ts'

export interface LeccionEnTemario {
  leccion: Leccion
  estado: EstadoLeccion
  /** Estrellas de la lección: las del ejercicio con menos (todas deben llegar al objetivo, R-PROG-1). */
  estrellas: number
}

export interface ResumenTemario {
  lecciones: LeccionEnTemario[]
  superadas: number
  /** La lección abierta (la que toca), si queda alguna. */
  enCurso: LeccionEnTemario | undefined
}

/** Junta lecciones y progreso para pintar el temario (P5) y el inicio (P4). */
export function resumirTemario(
  lecciones: readonly Leccion[],
  progresoLecciones: readonly ProgresoLeccion[],
  progresoElementos: readonly ProgresoElemento[],
): ResumenTemario {
  const ordenadas = [...lecciones].sort((a, b) => a.orden - b.orden)
  const superadas = new Set(progresoLecciones.filter((p) => p.superada).map((p) => p.leccion))
  const estados = estadosLecciones(
    ordenadas.map((leccion) => leccion.id),
    superadas,
  )
  const estrellasPorElemento = new Map(progresoElementos.map((p) => [p.elemento, p.mejoresEstrellas]))

  const enTemario = ordenadas.map((leccion) => ({
    leccion,
    estado: estados.get(leccion.id) ?? 'bloqueada',
    estrellas:
      leccion.elementos.length === 0 ? 0 : Math.min(...leccion.elementos.map((elemento) => estrellasPorElemento.get(elemento) ?? 0)),
  }))
  return {
    lecciones: enTemario,
    superadas: enTemario.filter((l) => l.estado === 'superada').length,
    enCurso: enTemario.find((l) => l.estado === 'abierta'),
  }
}
