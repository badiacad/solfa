import type { Leccion, ProgresoElemento } from '../../data/esquema.ts'

/** Primer ejercicio que aún no llega al objetivo; si todos llegan, el primero (para repasar). */
export function siguienteEjercicio(leccion: Leccion, progreso: ReadonlyMap<string, ProgresoElemento>): string | undefined {
  return (
    leccion.elementos.find((id) => (progreso.get(id)?.mejoresEstrellas ?? 0) < leccion.objetivoEstrellas) ?? leccion.elementos[0]
  )
}
