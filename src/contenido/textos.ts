import obrasCa from '../../content/gtr/g1/obras.ca.json'
import obrasEn from '../../content/gtr/g1/obras.en.json'
import obrasEs from '../../content/gtr/g1/obras.es.json'
import textosCa from '../../content/gtr/g1/textos.ca.json'
import textosEn from '../../content/gtr/g1/textos.en.json'
import textosEs from '../../content/gtr/g1/textos.es.json'
import { IDIOMA_POR_DEFECTO, type Idioma } from '../i18n/idiomas.ts'

export interface TextosObra {
  titulo: string
  autor: string
}

export interface TextosLeccion {
  titulo: string
  explicacion: string
  ejercicios: Record<string, string>
}

/** Textos de las lecciones por idioma (R4: se escriben en español y se traducen al cerrar cada lección). */
export const TEXTOS_POR_IDIOMA: Readonly<Record<Idioma, Record<string, TextosLeccion>>> = {
  es: textosEs,
  ca: textosCa,
  en: textosEn,
}

type TablaTextosObra = Readonly<Record<Idioma, Record<string, TextosObra>>>

/** Títulos y autores de las obras por idioma (`obras.<idioma>.json`, V4.4). */
export const TEXTOS_OBRAS_POR_IDIOMA: TablaTextosObra = {
  es: obrasEs,
  ca: obrasCa,
  en: obrasEn,
}

/** Idioma conocido de una etiqueta (`ca-ES` → `ca`), o `undefined`. */
function idiomaConocido(etiqueta: string): Idioma | undefined {
  const idioma = etiqueta.split('-')[0] ?? ''
  return Object.hasOwn(TEXTOS_POR_IDIOMA, idioma) ? (idioma as Idioma) : undefined
}

function buscar(id: string, idioma: Idioma): TextosLeccion | undefined {
  const textos = TEXTOS_POR_IDIOMA[idioma]
  return Object.hasOwn(textos, id) ? textos[id] : undefined
}

/** Textos de una lección en `idioma`; si ese idioma no la tiene (o no se conoce), en español. */
export function textosLeccion(id: string, idioma: string = IDIOMA_POR_DEFECTO): TextosLeccion | undefined {
  const conocido = idiomaConocido(idioma)
  return (conocido && buscar(id, conocido)) || buscar(id, IDIOMA_POR_DEFECTO)
}

function buscarObra(nombre: string, idioma: Idioma, tabla: TablaTextosObra): TextosObra | undefined {
  const textos = tabla[idioma]
  return Object.hasOwn(textos, nombre) ? textos[nombre] : undefined
}

/** Título y autor de una obra en `idioma`; si ese idioma no la tiene (o no se conoce), en español. */
export function textosObra(nombre: string, idioma: string = IDIOMA_POR_DEFECTO, tabla: TablaTextosObra = TEXTOS_OBRAS_POR_IDIOMA): TextosObra | undefined {
  const conocido = idiomaConocido(idioma)
  return (conocido && buscarObra(nombre, conocido, tabla)) || buscarObra(nombre, IDIOMA_POR_DEFECTO, tabla)
}

/** Nombre de un ejercicio en `idioma`; si falta, en español y, si tampoco está, su id. */
export function nombreEjercicio(leccion: string, ejercicio: string, idioma: string = IDIOMA_POR_DEFECTO): string {
  for (const textos of [textosLeccion(leccion, idioma), buscar(leccion, IDIOMA_POR_DEFECTO)]) {
    const nombres = textos?.ejercicios
    if (nombres && Object.hasOwn(nombres, ejercicio)) return nombres[ejercicio]
  }
  return ejercicio
}
