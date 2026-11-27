import { describe, expect, it } from 'vitest'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { crearMotorActuacion, indiceDeAsignacion, MARGEN_ESCUCHA_S } from './motorActuacion.ts'
import { PULSOS_PREPARACION } from './motorPractica.ts'

/**
 * 60 ppm: un pulso por segundo. Con la preparación de 2 pulsos y el inicio en 10 s, las notas suenan en
 * 12, 13, 14 y 16 s. Grado 1: a tiempo ±150 ms, tolerancia ±500 ms.
 */
const MI = 64
const FA = 65
const SOL = 67
const INICIO_S = 10
const GRADO = 1

function nota(i: number, midi: number, inicio: number): NotaEsperada {
  return { i, midi, inicio, duracion: 1, compas: 1, cuerda: 1, traste: midi - MI }
}

const LISTA: ListaNotas = {
  id: 'prueba',
  tempo: [{ pulso: 0, ppm: 60 }],
  compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
  notas: [nota(0, MI, 0), nota(1, FA, 1), nota(2, SOL, 2), nota(3, FA, 4)],
}
const INSTANTES = [12, 13, 14, 16]

const calibrado = (retardoMs = 0) => crearMotorActuacion(LISTA, INICIO_S, { grado: GRADO, retardoMs })

describe('crearMotorActuacion', () => {
  it('la pista no se para: avanza siempre al tempo original', () => {
    const motor = calibrado()

    expect(motor.posicion(INICIO_S)).toBe(-PULSOS_PREPARACION)
    expect(motor.posicion(20)).toBe(8)
  })

  it('todo a tiempo y correcto: 100 puntos y 3 estrellas', () => {
    const motor = calibrado()

    ;[MI, FA, SOL, FA].forEach((midi, i) => motor.oir({ midi, instanteS: INSTANTES[i]! }))

    expect(motor.terminado()).toBe(true)
    expect(motor.resultados().every((r) => r?.tono === 'correcta' && r.ritmo === 'aTiempo')).toBe(true)
    expect(motor.puntuacion()).toMatchObject({ total: 100, estrellas: 3, ritmoPuntuado: true })
  })

  it('descuenta el retardo calibrado antes de medir el ritmo', () => {
    const motor = calibrado(200)

    motor.oir({ midi: MI, instanteS: 12.2 })

    expect(motor.resultados()[0]).toEqual({ tono: 'correcta', ritmo: 'aTiempo' })
  })

  it('adelantada, atrasada y equivocada, cada una en su nota', () => {
    const motor = calibrado()

    motor.oir({ midi: MI, instanteS: 11.7 })
    motor.oir({ midi: FA, instanteS: 13.3 })
    motor.oir({ midi: FA, instanteS: 14 })

    expect(motor.resultados().slice(0, 3)).toEqual([
      { tono: 'correcta', ritmo: 'adelantada' },
      { tono: 'correcta', ritmo: 'atrasada' },
      { tono: 'equivocada', ritmo: 'aTiempo' },
    ])
  })

  it('cuenta la primera nota que llega a cada esperada; las siguientes van a la próxima o se ignoran', () => {
    const motor = calibrado()

    motor.oir({ midi: MI, instanteS: 12 })
    motor.oir({ midi: MI, instanteS: 12.05 })

    expect(motor.resultados()[0]).toEqual({ tono: 'correcta', ritmo: 'aTiempo' })
    expect(motor.resultados()[1]).toBeNull()
  })

  it('una nota oída lejos de todas las esperadas no penaliza', () => {
    const motor = calibrado()

    motor.oir({ midi: SOL, instanteS: 15 })

    expect(motor.resultados().every((r) => r === null)).toBe(true)
  })

  it('las notas cuya ventana pasa sin sonar quedan como no tocadas', () => {
    const motor = calibrado()

    motor.cerrarHasta(12.4)
    expect(motor.resultados()[0]).toBeNull()
    motor.cerrarHasta(12 + motor.ventanas.toleranciaMs / 1000 + MARGEN_ESCUCHA_S + 0.01)

    expect(motor.resultados()[0]).toEqual({ tono: 'noTocada', ritmo: 'noTocada' })
    expect(motor.resultados()[1]).toBeNull()
  })

  it('al cerrar todo sin tocar nada, 0 puntos', () => {
    const motor = calibrado()

    motor.cerrarHasta(100)

    expect(motor.terminado()).toBe(true)
    expect(motor.puntuacion()).toMatchObject({ total: 0, estrellas: 0 })
  })

  it('sin calibración el ritmo no puntúa (R-CAL-4) ni se descuenta retardo', () => {
    const motor = crearMotorActuacion(LISTA, INICIO_S, { grado: GRADO, retardoMs: null })

    ;[MI, FA, SOL, FA].forEach((midi, i) => motor.oir({ midi, instanteS: INSTANTES[i]! + 0.3 }))

    expect(motor.ritmoPuntuado).toBe(false)
    expect(motor.puntuacion()).toMatchObject({ total: 100, ritmoPuntuado: false })
  })

  it('la misma nota en otra octava cuenta como octava equivocada', () => {
    const motor = calibrado()

    motor.oir({ midi: MI + 12, instanteS: 12 })

    expect(motor.resultados()[0]).toEqual({ tono: 'octava', ritmo: 'aTiempo' })
  })

  it('una nota no tocada no impide puntuar la siguiente', () => {
    const motor = calibrado()

    motor.cerrarHasta(13.2)
    motor.oir({ midi: FA, instanteS: 13 })

    expect(motor.resultados().slice(0, 2)).toEqual([
      { tono: 'noTocada', ritmo: 'noTocada' },
      { tono: 'correcta', ritmo: 'aTiempo' },
    ])
  })

  it.each([Number.NaN, -5, 5000])('un retardo no válido (%s) cuenta como sin calibración', (retardoMs) => {
    expect(crearMotorActuacion(LISTA, INICIO_S, { grado: GRADO, retardoMs }).ritmoPuntuado).toBe(false)
  })

  it('un grado no válido es un error', () => {
    expect(() => crearMotorActuacion(LISTA, INICIO_S, { grado: 0, retardoMs: 0 })).toThrow(RangeError)
  })

  it('ignora notas oídas con valores no válidos', () => {
    const motor = calibrado()

    motor.oir({ midi: MI, instanteS: Number.NaN })
    motor.oir({ midi: 64.5, instanteS: 12 })

    expect(motor.resultados()[0]).toBeNull()
  })

  it.each<[string, Partial<ListaNotas>]>([
    ['sin tempo', { tempo: [] }],
    ['sin notas', { notas: [] }],
    ['con una nota rota', { notas: [{ ...LISTA.notas[0]!, inicio: Number.NaN }] }],
  ])('una lista %s es un error', (_caso, cambio) => {
    expect(() => crearMotorActuacion({ ...LISTA, ...cambio }, 0, { grado: GRADO, retardoMs: 0 })).toThrow(RangeError)
  })

  it('notas rápidas con ventanas solapadas: una nota tardía no le roba el sitio a la siguiente', () => {
    // Corcheas a 60 ppm: 500 ms entre notas, igual que la tolerancia del grado 1.
    const corcheas: ListaNotas = { ...LISTA, notas: [{ ...nota(0, MI, 0), duracion: 0.5 }, { ...nota(1, FA, 0.5), duracion: 0.5 }, { ...nota(2, SOL, 1), duracion: 0.5 }] }
    const motor = crearMotorActuacion(corcheas, INICIO_S, { grado: GRADO, retardoMs: 0 })

    motor.oir({ midi: MI, instanteS: 12.3 })
    motor.oir({ midi: FA, instanteS: 12.5 })

    expect(motor.resultados().slice(0, 2)).toEqual([
      { tono: 'correcta', ritmo: 'atrasada' },
      { tono: 'correcta', ritmo: 'aTiempo' },
    ])
  })

  it('justo en el borde de la tolerancia cuenta como atrasada, no como no tocada', () => {
    const motor = calibrado()

    motor.oir({ midi: MI, instanteS: 12 + motor.ventanas.toleranciaMs / 1000 })

    expect(motor.resultados()[0]).toEqual({ tono: 'correcta', ritmo: 'atrasada' })
  })

  it('límite conocido: con notas iguales seguidas y ventanas solapadas, una tardía cuenta para la siguiente', () => {
    const iguales: ListaNotas = { ...LISTA, notas: [{ ...nota(0, MI, 0), duracion: 0.5 }, { ...nota(1, MI, 0.5), duracion: 0.5 }] }
    const motor = crearMotorActuacion(iguales, INICIO_S, { grado: GRADO, retardoMs: 0 })

    motor.oir({ midi: MI, instanteS: 12.4 })

    expect(motor.resultados()).toEqual([null, { tono: 'correcta', ritmo: 'aTiempo' }])
  })

  it('indiceDeAsignacion: primero la misma altura más cercana; si no hay, la primera pendiente', () => {
    const candidatas = [
      { midi: MI, desfaseMs: 300, pendiente: true },
      { midi: FA, desfaseMs: -200, pendiente: true },
      { midi: MI, desfaseMs: -700, pendiente: true },
    ]

    expect(indiceDeAsignacion(candidatas, MI, 500)).toBe(0)
    expect(indiceDeAsignacion(candidatas, FA, 500)).toBe(1)
    expect(indiceDeAsignacion(candidatas, SOL, 500)).toBe(0)
    expect(indiceDeAsignacion(candidatas.map((c) => ({ ...c, pendiente: false })), MI, 500)).toBe(-1)
  })
})
