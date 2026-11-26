import type { CambioCompas, CambioTempo, Instrumento, ListaNotas, NotaEsperada } from '../data/esquema.ts'

/** Límites de la lista de notas (docs/domain-model.md §3). */
export const MIDI_MINIMO = 0
export const MIDI_MAXIMO = 127

/**
 * Cuerdas por instrumento de cuerda (la 1 es la más aguda) y traste máximo. Son los del instrumento estándar
 * (guitarra de 6, bajo de 4, 24 trastes), no reglas de evaluación; un bajo de 5 cuerdas llegaría con su slice.
 */
export const CUERDAS: Readonly<Partial<Record<Instrumento, number>>> = Object.freeze({ gtr: 6, baj: 4 })
export const TRASTE_MAXIMO = 24

function esEntero(valor: unknown): valor is number {
  return Number.isInteger(valor)
}

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor)
}

function enRango(valor: unknown, minimo: number, maximo: number): boolean {
  return esEntero(valor) && valor >= minimo && valor <= maximo
}

function cuerdasDe(instrumento: Instrumento): number | undefined {
  return Object.hasOwn(CUERDAS, instrumento) ? CUERDAS[instrumento] : undefined
}

function revisarCamposBase(nota: NotaEsperada, posicion: number): string[] {
  const donde = `nota ${posicion}`
  const problemas: string[] = []
  if (nota.i !== posicion) problemas.push(`${donde}: el índice es ${nota.i} y debería ser ${posicion}`)
  if (!enRango(nota.midi, MIDI_MINIMO, MIDI_MAXIMO)) {
    problemas.push(`${donde}: midi ${nota.midi} fuera de ${MIDI_MINIMO}–${MIDI_MAXIMO}`)
  }
  if (!esNumeroFinito(nota.inicio) || nota.inicio < 0) problemas.push(`${donde}: el inicio debe ser un número ≥ 0`)
  if (!esNumeroFinito(nota.duracion) || nota.duracion <= 0) problemas.push(`${donde}: la duración debe ser mayor que 0`)
  if (!esEntero(nota.compas) || nota.compas < 1) problemas.push(`${donde}: compás ${nota.compas} no válido`)
  return problemas
}

function revisarCuerdaYTraste(nota: NotaEsperada, posicion: number, cuerdas: number): string[] {
  const donde = `nota ${posicion}`
  const problemas: string[] = []
  if (!enRango(nota.cuerda, 1, cuerdas)) problemas.push(`${donde}: cuerda ${nota.cuerda} fuera de 1–${cuerdas}`)
  if (!enRango(nota.traste, 0, TRASTE_MAXIMO)) problemas.push(`${donde}: traste ${nota.traste} fuera de 0–${TRASTE_MAXIMO}`)
  return problemas
}

/** Devuelve las posiciones donde un valor va por detrás del anterior (o no es un número finito). */
function posicionesFueraDeOrden(valores: unknown[], estricto: boolean): number[] {
  return valores.flatMap((valor, i) => {
    if (i === 0) return []
    const anterior = valores[i - 1]
    if (!esNumeroFinito(valor) || !esNumeroFinito(anterior)) return [i]
    return (estricto ? valor <= anterior : valor < anterior) ? [i] : []
  })
}

function revisarMapa(mapa: CambioTempo[] | CambioCompas[], nombre: string): string[] {
  const problemas: string[] = []
  if (mapa.length === 0 || mapa[0]?.pulso !== 0) problemas.push(`El mapa de ${nombre} debe empezar en el pulso 0`)
  if (posicionesFueraDeOrden(mapa.map((cambio) => cambio.pulso), true).length > 0) {
    problemas.push(`Los cambios de ${nombre} deben ir en orden de pulso`)
  }
  return problemas
}

function esPotenciaDeDos(valor: number): boolean {
  return esEntero(valor) && valor > 0 && (valor & (valor - 1)) === 0
}

function revisarMapas(lista: ListaNotas): string[] {
  const problemas = [...revisarMapa(lista.tempo, 'tempo'), ...revisarMapa(lista.compas, 'compás')]
  if (lista.tempo.some((cambio) => !esNumeroFinito(cambio.ppm) || cambio.ppm <= 0)) {
    problemas.push('El tempo debe ser mayor que 0')
  }
  if (lista.compas.some((cambio) => !esEntero(cambio.numerador) || cambio.numerador < 1)) {
    problemas.push('El numerador del compás debe ser un entero positivo')
  }
  if (lista.compas.some((cambio) => !esPotenciaDeDos(cambio.denominador))) {
    problemas.push('El denominador del compás debe ser 1, 2, 4, 8, 16…')
  }
  return problemas
}

/**
 * Revisa una lista de notas esperadas (M3). La lista se genera desde su fuente y nunca se edita a mano:
 * esta revisión detecta errores del generador o del contenido. Devuelve los problemas; vacía si es válida.
 * Las notas de un acorde comparten `inicio`, así que el orden admite inicios iguales.
 */
export function revisarListaNotas(lista: ListaNotas, instrumento: Instrumento): string[] {
  const problemas = revisarMapas(lista)
  if (lista.notas.length === 0) problemas.push('La lista no tiene notas')

  const cuerdas = cuerdasDe(instrumento)
  lista.notas.forEach((nota, posicion) => {
    problemas.push(...revisarCamposBase(nota, posicion))
    if (cuerdas !== undefined) problemas.push(...revisarCuerdaYTraste(nota, posicion, cuerdas))
  })
  for (const posicion of posicionesFueraDeOrden(lista.notas.map((nota) => nota.inicio), false)) {
    problemas.push(`nota ${posicion}: empieza antes que la anterior; las notas deben ir en orden`)
  }
  return problemas
}
