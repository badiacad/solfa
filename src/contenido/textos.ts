import textosEs from '../../content/gtr/g1/textos.es.json'

export interface TextosLeccion {
  titulo: string
  explicacion: string
  ejercicios: Record<string, string>
}

/**
 * Textos de las lecciones. Por ahora solo en español (R4: se traducen al cerrar cada lección);
 * en catalán e inglés se muestra el español hasta que exista la traducción.
 */
const TEXTOS: Record<string, TextosLeccion> = textosEs

export function textosLeccion(id: string): TextosLeccion | undefined {
  return Object.hasOwn(TEXTOS, id) ? TEXTOS[id] : undefined
}

export function nombreEjercicio(leccion: string, ejercicio: string): string {
  return textosLeccion(leccion)?.ejercicios[ejercicio] ?? ejercicio
}
