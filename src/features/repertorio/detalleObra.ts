import type { TFunction } from 'i18next'
import { nombreDeObra } from '../../contenido/ids.ts'
import type { Elemento, Leccion, ListaNotas, ProgresoElemento } from '../../data/esquema.ts'

export interface ObraEnRepertorio {
  id: string
  /** Nombre dentro del id (`obra.<nombre>.<instrumento>`): clave de sus textos. */
  nombre: string
  /** Número de la lección desde la que se puede tocar; `undefined` si no se conoce. */
  leccion: number | undefined
  /** Compás de la obra (`3/4`), sacado de su lista de notas. */
  compas: string | undefined
  estrellas: number
  fuente: string
  licencia: string
  /** Id del archivo MusicXML guardado en `archivos`, si lo hay. */
  archivoOriginal: string | undefined
}

/** Compás inicial de una lista de notas, como `numerador/denominador`. */
export function compasDeLista(lista: ListaNotas | undefined): string | undefined {
  const compas = lista?.compas[0]
  return compas ? `${compas.numerador}/${compas.denominador}` : undefined
}

/** Junta lo que se sabe de una obra (elemento, lección, lista de notas y progreso); la usan la lista y la ficha. */
export function construirObra(elemento: Elemento, leccion: Leccion | undefined, lista: ListaNotas | undefined, progreso: ProgresoElemento | undefined): ObraEnRepertorio {
  return {
    id: elemento.id,
    nombre: nombreDeObra(elemento.id) ?? elemento.id,
    leccion: leccion?.orden,
    compas: compasDeLista(lista),
    estrellas: progreso?.mejoresEstrellas ?? 0,
    fuente: elemento.fuente ?? '',
    licencia: elemento.licencia ?? '',
    archivoOriginal: elemento.archivoOriginal,
  }
}

/** «Desde la lección 3 · 3/4»: lo que se sabe de la obra, sin huecos si falta la lección o el compás. */
export function detalleObra(t: TFunction, obra: Pick<ObraEnRepertorio, 'leccion' | 'compas'>): string {
  const partes = [obra.leccion === undefined ? undefined : t('repertorio.desdeLeccion', { numero: obra.leccion }), obra.compas]
  return partes.filter(Boolean).join(' · ')
}
