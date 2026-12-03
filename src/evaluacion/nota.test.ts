import { describe, expect, it } from 'vitest'
import {
  duracionPulsoMs,
  evaluarNota,
  evaluarRitmo,
  evaluarTono,
  midiDeFrecuencia,
  ventanasRitmo,
} from './nota.ts'
import { tramoDeGrado } from './reglas.ts'

const MI4 = 64
const VENTANAS_TEST = { aTiempoMs: 100, toleranciaMs: 400 }

describe('midiDeFrecuencia', () => {
  it.each([
    [440, 69],
    [329.63, 64],
    [82.41, 40],
    [880, 81],
  ])('%s Hz es MIDI %s', (hz, midi) => {
    expect(midiDeFrecuencia(hz)).toBeCloseTo(midi, 1)
  })

  it.each([0, -440, Number.NaN, Number.POSITIVE_INFINITY])('una frecuencia no válida (%s) da null', (hz) => {
    expect(midiDeFrecuencia(hz)).toBeNull()
  })
})

describe('evaluarTono (R-NOTA-1, R-NOTA-2)', () => {
  it('acepta la nota correcta aunque esté algo desafinada', () => {
    expect(evaluarTono(MI4, 64.4)).toBe('correcta')
    expect(evaluarTono(MI4, 63.6)).toBe('correcta')
  })

  it('justo a medio semitono redondea hacia arriba', () => {
    expect(evaluarTono(MI4, 64.5)).toBe('equivocada')
    expect(evaluarTono(MI4, 63.5)).toBe('correcta')
  })

  it('otra nota es nota equivocada', () => {
    expect(evaluarTono(MI4, 65)).toBe('equivocada')
  })

  it.each([52, 76, 40])('la misma nota en otra octava (%s) es octava equivocada', (midi) => {
    expect(evaluarTono(MI4, midi)).toBe('octava')
  })
})

describe('tramos', () => {
  it.each([
    [1, 'inicial'],
    [2, 'inicial'],
    [3, 'medio'],
    [5, 'medio'],
    [6, 'avanzado'],
    [8, 'avanzado'],
  ] as const)('el grado %s es %s', (grado, tramo) => {
    expect(tramoDeGrado(grado)).toBe(tramo)
  })

  it.each([0, -1, 1.5, Number.NaN])('rechaza el grado %s', (grado) => {
    expect(() => tramoDeGrado(grado)).toThrow(RangeError)
  })
})

describe('ventanasRitmo (R-RITMO-1 a R-RITMO-3)', () => {
  it('a 60 ppm el pulso dura 1000 ms y a 120, 500 ms', () => {
    expect(duracionPulsoMs(60)).toBe(1000)
    expect(duracionPulsoMs(120)).toBe(500)
  })

  it('en grado 1 a 72 ppm: ±125 ms a tiempo y ±416,7 ms de tolerancia', () => {
    const ventanas = ventanasRitmo(72, 1)

    expect(ventanas.aTiempoMs).toBeCloseTo(125)
    expect(ventanas.toleranciaMs).toBeCloseTo(416.67, 1)
  })

  it('la ventana a tiempo no pasa de 150 ms a tempo lento', () => {
    expect(ventanasRitmo(40, 1).aTiempoMs).toBe(150)
  })

  it('la ventana a tiempo no baja de 40 ms a tempo rápido', () => {
    expect(ventanasRitmo(200, 8).aTiempoMs).toBe(40)
  })

  it('a un tempo extremo la tolerancia puede quedar por debajo de a tiempo: no hay banda desviada', () => {
    // A 600 ppm el pulso dura 100 ms: a tiempo se limita a 40 ms y la tolerancia (30 %) son 30 ms.
    const ventanas = ventanasRitmo(600, 8)

    expect(ventanas.aTiempoMs).toBe(40)
    expect(ventanas.toleranciaMs).toBeCloseTo(30)
    expect(evaluarRitmo(35, ventanas)).toBe('aTiempo')
    expect(evaluarRitmo(41, ventanas)).toBe('noTocada')
  })

  it.each([0, -60, Number.NaN, Number.POSITIVE_INFINITY])('rechaza el tempo %s', (ppm) => {
    expect(() => ventanasRitmo(ppm, 1)).toThrow(RangeError)
  })
})

describe('evaluarRitmo (R-RITMO-2, R-RITMO-4)', () => {
  const ventanas = VENTANAS_TEST

  it.each([
    [0, 'aTiempo'],
    [100, 'aTiempo'],
    [-100, 'aTiempo'],
    [101, 'atrasada'],
    [-101, 'adelantada'],
    [400, 'atrasada'],
    [401, 'noTocada'],
    [-401, 'noTocada'],
    [Number.NaN, 'noTocada'],
    [Number.POSITIVE_INFINITY, 'noTocada'],
  ] as const)('un desfase de %s ms es %s', (desfase, resultado) => {
    expect(evaluarRitmo(desfase, ventanas)).toBe(resultado)
  })
})

describe('evaluarNota', () => {
  const ventanas = VENTANAS_TEST

  it('sin detección, la nota no se ha tocado', () => {
    expect(evaluarNota(MI4, null, ventanas)).toEqual({ tono: 'noTocada', ritmo: 'noTocada' })
  })

  it('registra tono y ritmo por separado: correcta y atrasada', () => {
    expect(evaluarNota(MI4, { midi: 64, desfaseMs: 200 }, ventanas)).toEqual({ tono: 'correcta', ritmo: 'atrasada' })
  })

  it('una nota equivocada a tiempo conserva su ritmo (la puntuación decide si cuenta)', () => {
    expect(evaluarNota(MI4, { midi: 65, desfaseMs: 0 }, ventanas)).toEqual({ tono: 'equivocada', ritmo: 'aTiempo' })
  })

  it('una detección con altura no válida cuenta como no tocada', () => {
    expect(evaluarNota(MI4, { midi: Number.NaN, desfaseMs: 0 }, ventanas)).toEqual({ tono: 'noTocada', ritmo: 'noTocada' })
  })

  it('fuera de la tolerancia es no tocada aunque la nota sea correcta (R-RITMO-4)', () => {
    expect(evaluarNota(MI4, { midi: 64, desfaseMs: 500 }, ventanas)).toEqual({ tono: 'noTocada', ritmo: 'noTocada' })
  })
})
