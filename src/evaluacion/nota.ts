import { A_TIEMPO_MAXIMO_MS, A_TIEMPO_MINIMO_MS, VENTANAS_RITMO, tramoDeGrado } from './reglas.ts'

const MIDI_LA4 = 69
const HZ_LA4 = 440
const SEMITONOS_POR_OCTAVA = 12
const MS_POR_MINUTO = 60_000

/** Altura MIDI (con decimales) de una frecuencia, con La4 = 440 Hz = 69; `null` si la frecuencia no es válida. */
export function midiDeFrecuencia(hz: number): number | null {
  if (!Number.isFinite(hz) || hz <= 0) return null
  return MIDI_LA4 + SEMITONOS_POR_OCTAVA * Math.log2(hz / HZ_LA4)
}

export type ResultadoTono = 'correcta' | 'octava' | 'equivocada'

/**
 * R-NOTA-1 y R-NOTA-2 (`midiEsperado` es un MIDI entero de la lista de notas): redondea la altura detectada
 * al semitono más cercano (la afinación no penaliza; justo a medio semitono redondea hacia arriba)
 * y la compara con la esperada; la misma nota en otra octava es "octava equivocada".
 */
export function evaluarTono(midiEsperado: number, midiDetectado: number): ResultadoTono {
  const detectado = Math.round(midiDetectado)
  if (detectado === midiEsperado) return 'correcta'
  const mismaNota = (detectado - midiEsperado) % SEMITONOS_POR_OCTAVA === 0
  return mismaNota ? 'octava' : 'equivocada'
}

export interface VentanasRitmo {
  aTiempoMs: number
  toleranciaMs: number
}

/** Duración de un pulso en milisegundos (R-RITMO-1). El tempo sale de la lección: uno no válido es un error. */
export function duracionPulsoMs(ppm: number): number {
  if (!Number.isFinite(ppm) || ppm <= 0) throw new RangeError(`Tempo no válido: ${ppm}`)
  return MS_POR_MINUTO / ppm
}

/**
 * R-RITMO-1 a R-RITMO-3: ventanas del grado a ese tempo. Solo la de "a tiempo" se limita a 40–150 ms.
 * Si a un tempo extremo la tolerancia quedara por debajo, no hay banda de adelantada o atrasada:
 * `evaluarRitmo` comprueba primero "a tiempo".
 */
export function ventanasRitmo(ppm: number, grado: number): VentanasRitmo {
  const pulso = duracionPulsoMs(ppm)
  const { aTiempo, tolerancia } = VENTANAS_RITMO[tramoDeGrado(grado)]
  const aTiempoMs = Math.min(A_TIEMPO_MAXIMO_MS, Math.max(A_TIEMPO_MINIMO_MS, pulso * aTiempo))
  return { aTiempoMs, toleranciaMs: pulso * tolerancia }
}

export type ResultadoRitmo = 'aTiempo' | 'adelantada' | 'atrasada' | 'noTocada'
/** Todos los valores de `ResultadoRitmo` (para validar datos externos). */
export const RITMOS_NOTA = ['aTiempo', 'adelantada', 'atrasada', 'noTocada'] as const satisfies readonly ResultadoRitmo[]

/**
 * R-RITMO-2 y R-RITMO-4: clasifica el desfase (ms, ya descontado el retardo; negativo = antes de tiempo).
 * Fuera de la tolerancia, la nota cuenta como no tocada.
 */
export function evaluarRitmo(desfaseMs: number, ventanas: VentanasRitmo): ResultadoRitmo {
  if (!Number.isFinite(desfaseMs)) return 'noTocada'
  const distancia = Math.abs(desfaseMs)
  if (distancia <= ventanas.aTiempoMs) return 'aTiempo'
  if (distancia > ventanas.toleranciaMs) return 'noTocada'
  return desfaseMs < 0 ? 'adelantada' : 'atrasada'
}

/** Lo que el oído de la app captó para una nota esperada: su altura y cuándo empezó respecto a lo previsto. */
export interface Deteccion {
  midi: number
  desfaseMs: number
}

export type TonoNota = ResultadoTono | 'noTocada'
/** Todos los valores de `TonoNota` (para validar datos externos). */
export const TONOS_NOTA = ['correcta', 'octava', 'equivocada', 'noTocada'] as const satisfies readonly TonoNota[]

export interface ResultadoNota {
  tono: TonoNota
  ritmo: ResultadoRitmo
}

/**
 * Resultado de una nota esperada (business-logic.md §2). Sin detección dentro de la tolerancia, "no tocada".
 * El tono y el ritmo se registran por separado.
 */
export function evaluarNota(midiEsperado: number, deteccion: Deteccion | null, ventanas: VentanasRitmo): ResultadoNota {
  // Una detección con valores no válidos se trata como si no hubiera sonado nada.
  if (deteccion === null || !Number.isFinite(deteccion.midi)) return { tono: 'noTocada', ritmo: 'noTocada' }
  const ritmo = evaluarRitmo(deteccion.desfaseMs, ventanas)
  if (ritmo === 'noTocada') return { tono: 'noTocada', ritmo }
  return { tono: evaluarTono(midiEsperado, deteccion.midi), ritmo }
}
