import { describe, expect, it } from 'vitest'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { crearMotorPractica, FALLOS_MAXIMOS, PULSOS_PREPARACION, TEMPO_MAXIMO, TEMPO_MINIMO } from './motorPractica.ts'

/** 60 ppm al 100 %: un pulso por segundo, para que las cuentas se lean solas. */
const PPM = 60
const MI = 64
const FA = 65
const SOL = 67

function nota(i: number, midi: number, inicio: number, compas = 1): NotaEsperada {
  return { i, midi, inicio, duracion: 1, compas, cuerda: 1, traste: midi - MI }
}

const LISTA: ListaNotas = {
  id: 'prueba',
  tempo: [{ pulso: 0, ppm: PPM }],
  compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
  notas: [nota(0, MI, 0), nota(1, FA, 1), nota(2, SOL, 2, 1), nota(3, FA, 4, 2)],
}

describe('crearMotorPractica (R-PRAC-1)', () => {
  it('la pista empieza antes de la primera nota y avanza al tempo', () => {
    const motor = crearMotorPractica(LISTA, 10)

    expect(motor.posicion(10)).toBe(-PULSOS_PREPARACION)
    expect(motor.posicion(11)).toBe(-1)
  })

  it('se para en la nota esperada hasta que suena', () => {
    const motor = crearMotorPractica(LISTA, 10)

    expect(motor.posicion(30)).toBe(0)
    expect(motor.esperada()?.i).toBe(0)
  })

  it('con la nota correcta sigue desde ese momento', () => {
    const motor = crearMotorPractica(LISTA, 10)

    expect(motor.oir({ midi: MI, instanteS: 30 })).toBe('correcta')

    expect(motor.esperada()?.i).toBe(1)
    expect(motor.posicion(30.5)).toBe(0.5)
    expect(motor.posicion(40)).toBe(1)
  })

  it('una nota equivocada no avanza y se guarda como fallo con su tipo y compás (R-PRAC-3)', () => {
    const motor = crearMotorPractica(LISTA, 10)

    expect(motor.oir({ midi: SOL, instanteS: 12 })).toBe('equivocada')
    expect(motor.oir({ midi: MI + 12, instanteS: 13 })).toBe('octava')

    expect(motor.esperada()?.i).toBe(0)
    expect(motor.fallos()).toEqual([
      { i: 0, compas: 1, tipo: 'equivocada', midiEsperado: MI, midiOido: SOL, trasteEsperado: 0 },
      { i: 0, compas: 1, tipo: 'octava', midiEsperado: MI, midiOido: MI + 12, trasteEsperado: 0 },
    ])
    expect(motor.ultimaOida()).toMatchObject({ midi: MI + 12, resultado: 'octava' })
  })

  it('la nota correcta vale aunque llegue antes que la pista (el ritmo no se exige)', () => {
    const motor = crearMotorPractica(LISTA, 10)

    motor.oir({ midi: MI, instanteS: 10.5 })

    expect(motor.esperada()?.i).toBe(1)
    expect(motor.posicion(10.5)).toBe(-1.5)
  })

  it('termina al tocar todas; después no hay nota esperada ni más fallos', () => {
    const motor = crearMotorPractica(LISTA, 0)

    ;[MI, FA, SOL, FA].forEach((midi, i) => motor.oir({ midi, instanteS: 10 + i }))

    expect(motor.terminado()).toBe(true)
    expect(motor.esperada()).toBeNull()
    expect(motor.oir({ midi: MI, instanteS: 20 })).toBeNull()
    expect(motor.fallos()).toEqual([])
    expect(motor.posicion(1000)).toBe(5)
  })

  it('al cambiar el tempo, la pista no salta y sigue al nuevo', () => {
    const motor = crearMotorPractica(LISTA, 10)

    motor.cambiarTempo(-10, 11)

    expect(motor.tempoPorcentaje()).toBe(50)
    expect(motor.posicion(11)).toBe(-1)
    expect(motor.posicion(12)).toBe(-0.5)
  })

  it('el tempo se queda entre el mínimo y el máximo', () => {
    const motor = crearMotorPractica(LISTA, 0, 90)

    motor.cambiarTempo(5, 0)
    expect(motor.tempoPorcentaje()).toBe(TEMPO_MAXIMO)
    motor.cambiarTempo(-100, 0)
    expect(motor.tempoPorcentaje()).toBe(TEMPO_MINIMO)
  })

  it('ordena las notas por su inicio aunque lleguen desordenadas', () => {
    const motor = crearMotorPractica({ ...LISTA, notas: [...LISTA.notas].reverse() }, 0)

    expect(motor.esperada()?.i).toBe(0)
  })

  it.each([[[]], [[{ pulso: 0, ppm: Number.NaN }]], [[{ pulso: 0, ppm: 0 }]]])('sin tempo válido (%j), es un error', (tempo) => {
    expect(() => crearMotorPractica({ ...LISTA, tempo }, 0)).toThrow(RangeError)
  })

  it('una nota mal formada en la lista es un error', () => {
    expect(() => crearMotorPractica({ ...LISTA, notas: [{ ...LISTA.notas[0]!, midi: 64.5 }] }, 0)).toThrow(RangeError)
    expect(() => crearMotorPractica({ ...LISTA, notas: [{ ...LISTA.notas[0]!, inicio: Number.NaN }] }, 0)).toThrow(RangeError)
  })

  it('instantes y tempos no válidos se ignoran sin romper la pista', () => {
    const motor = crearMotorPractica(LISTA, 10, Number.NaN)

    expect(motor.tempoPorcentaje()).toBe(TEMPO_MAXIMO)
    expect(motor.oir({ midi: MI, instanteS: Number.NaN })).toBeNull()
    motor.cambiarTempo(1, Number.NaN)
    expect(motor.posicion(11)).toBe(-1)
  })

  it('en pausa la pista se queda quieta y al reanudar sigue desde ahí', () => {
    const motor = crearMotorPractica(LISTA, 10)

    motor.pausar(11)
    expect(motor.pausado()).toBe(true)
    expect(motor.posicion(15)).toBe(-1)
    motor.reanudar(15)

    expect(motor.posicion(15.5)).toBe(-0.5)
    expect(motor.pausado()).toBe(false)
  })

  it('el tempo inicial se ajusta a la rejilla de pasos', () => {
    expect(crearMotorPractica(LISTA, 0, 87).tempoPorcentaje()).toBe(85)
  })

  it('parada en la nota, cambiar el tempo no la mueve', () => {
    const motor = crearMotorPractica(LISTA, 10)

    motor.cambiarTempo(-2, 30)

    expect(motor.posicion(40)).toBe(0)
  })

  it('guarda como mucho FALLOS_MAXIMOS fallos', () => {
    const motor = crearMotorPractica(LISTA, 0)

    for (let i = 0; i <= FALLOS_MAXIMOS; i++) motor.oir({ midi: SOL, instanteS: i })

    expect(motor.fallos()).toHaveLength(FALLOS_MAXIMOS)
  })
})
