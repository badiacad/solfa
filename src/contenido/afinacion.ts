// Sin dependencias: lo importan la app, el generador y el conversor de MusicXML.

/** MIDI de cada cuerda al aire en la afinación estándar; la cuerda 1 es la más aguda (Mi4 en guitarra). */
export const AFINACION_ESTANDAR: Readonly<Partial<Record<string, readonly number[]>>> = Object.freeze({
  gtr: [64, 59, 55, 50, 45, 40],
  baj: [43, 38, 33, 28],
})

/** Afinación estándar del instrumento (la única fuente); lanza si no es de cuerda. El llamador antepone su contexto al error. */
export function afinacionDe(instrumento: string): readonly number[] {
  const afinacion = Object.hasOwn(AFINACION_ESTANDAR, instrumento) ? AFINACION_ESTANDAR[instrumento] : undefined
  if (!afinacion) throw new Error(`${instrumento} no es un instrumento de cuerda`)
  return afinacion
}
