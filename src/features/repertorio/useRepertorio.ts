import { useLiveQuery } from 'dexie-react-hooks'
import { GRADO_ACTUAL, INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import type { BaseSolfa } from '../../data/base.ts'
import type { Elemento, Instrumento } from '../../data/esquema.ts'
import { construirObra, type ObraEnRepertorio } from './detalleObra.ts'

export type { ObraEnRepertorio } from './detalleObra.ts'

/** Lección sugerida (si la hay), lista de notas y progreso de un elemento, ya juntos como obra. */
async function leerObra(base: BaseSolfa, elemento: Elemento): Promise<ObraEnRepertorio> {
  const [leccion, lista, progreso] = await Promise.all([
    elemento.leccionSugerida ? base.lecciones.get(elemento.leccionSugerida) : undefined,
    base.listasNotas.get(elemento.listaNotas),
    base.progresoElementos.get(elemento.id),
  ])
  return construirObra(elemento, leccion, lista, progreso)
}

/** Primero las obras con lección (de menor a mayor lección), luego las sin lección; a igualdad, por id. */
function porLeccionEIdentificador(a: ObraEnRepertorio, b: ObraEnRepertorio): number {
  if (a.leccion !== b.leccion) {
    if (a.leccion === undefined) return 1
    if (b.leccion === undefined) return -1
    return a.leccion - b.leccion
  }
  return a.id.localeCompare(b.id)
}

/** Obras libres de un instrumento y grado con su progreso, por lección sugerida; `undefined` mientras se leen. */
export function useRepertorio(instrumento: Instrumento = INSTRUMENTO_ACTUAL, grado: number = GRADO_ACTUAL): ObraEnRepertorio[] | undefined {
  const base = useBase()
  return useLiveQuery(async () => {
    const elementos = await base.elementos.where('[instrumento+grado]').equals([instrumento, grado]).filter((e) => e.tipo === 'obra').toArray()
    const obras = await Promise.all(elementos.map((e) => leerObra(base, e)))
    return obras.sort(porLeccionEIdentificador)
  }, [base, instrumento, grado])
}

/** Una obra por su id: `undefined` mientras se lee y `null` si no existe o no es una obra. */
export function useObra(id: string): ObraEnRepertorio | null | undefined {
  const base = useBase()
  return useLiveQuery(async () => {
    const elemento = await base.elementos.get(id)
    return elemento?.tipo === 'obra' ? leerObra(base, elemento) : null
  }, [base, id])
}
