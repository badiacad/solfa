import type { Instrumento, Leccion, ListaNotas } from '../data/esquema.ts'
import { tipoDeId } from './ids.ts'
import { revisarListaNotas } from './listaNotas.ts'

/** Obra de un paquete (V4.4): su MusicXML y su `.notas.json` (generado con `npm run contenido`) vienen como texto. */
export interface ObraPaquete {
  /** Nombre en minúsculas y sin espacios; el id es `obra.<nombre>.<instrumento>`. */
  nombre: string
  /** Lección a partir de la cual se puede tocar (V4-D4: solo orienta, no bloquea nada). */
  leccionSugerida: string
  fuente: string
  licencia: string
  musicxml: string
  notasJson: string
}

/** Obra ya comprobada, lista para guardar. */
export interface ObraPreparada {
  id: string
  obra: ObraPaquete
  lista: ListaNotas
}

/** Lee el `.notas.json` de una obra: comprueba que es JSON y que tiene la forma de una lista de notas. */
function listaDeNotasJson(id: string, texto: string): ListaNotas {
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    throw new Error(`${id}: el .notas.json no es JSON válido`)
  }
  const { tempo, compas, notas } = (typeof datos === 'object' && datos !== null ? datos : {}) as Record<string, unknown>
  if (!Array.isArray(tempo) || !Array.isArray(compas) || !Array.isArray(notas)) throw new Error(`${id}: forma del .notas.json no válida`)
  return { id, tempo, compas, notas }
}

/** Comprueba las obras de un paquete y devuelve su lista de notas validada. Lanza un error con el primer problema. */
export function prepararObras(obras: readonly ObraPaquete[], lecciones: readonly Leccion[], instrumento: Instrumento): ObraPreparada[] {
  const idsLeccion = new Set(lecciones.map((leccion) => leccion.id))
  const vistos = new Set<string>()
  return obras.map((obra) => {
    const id = `obra.${obra.nombre}.${instrumento}`
    if (tipoDeId(id) !== 'obra') throw new Error(`${id}: no es un identificador de obra válido`)
    if (vistos.has(id)) throw new Error(`${id}: obra repetida`)
    vistos.add(id)
    if (!idsLeccion.has(obra.leccionSugerida)) throw new Error(`${id}: la lección sugerida ${obra.leccionSugerida} no existe en el paquete`)
    if (!obra.fuente.trim() || !obra.licencia.trim()) throw new Error(`${id}: falta la fuente o la licencia`)
    if (!obra.musicxml.trim()) throw new Error(`${id}: el MusicXML está vacío`)
    const lista = listaDeNotasJson(id, obra.notasJson)
    const problemas = revisarListaNotas(lista, instrumento)
    if (problemas.length > 0) throw new Error(`${id}: lista de notas no válida: ${problemas.join('; ')}`)
    return { id, obra, lista }
  })
}
