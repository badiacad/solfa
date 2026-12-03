import { describe, expect, it } from 'vitest'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { hzDeMidi } from '../sintetico.ts'
import { estadoDeCents, leerAfinador, posicionEnEscala } from './afinador.ts'

const GUITARRA = AFINACION_ESTANDAR.gtr!
const LA_GRAVE = 45

function conCents(midi: number, cents: number): number {
  return hzDeMidi(midi) * 2 ** (cents / 1200)
}

describe('leerAfinador, modo automático', () => {
  it.each(GUITARRA.map((midi, i) => [i + 1, midi] as const))('la cuerda %s al aire (MIDI %s) sale afinada', (cuerda, midi) => {
    expect(leerAfinador(hzDeMidi(midi), GUITARRA)).toEqual({ cuerda, midiObjetivo: midi, cents: 0, estado: 'afinada' })
  })

  it('el La un poco grave de la maqueta: cuerda 5, −6 cents', () => {
    expect(leerAfinador(conCents(LA_GRAVE, -6), GUITARRA)).toMatchObject({ cuerda: 5, cents: -6, estado: 'unPocoGrave' })
  })

  it('una nota entre dos cuerdas se compara con la más cercana', () => {
    expect(leerAfinador(hzDeMidi(LA_GRAVE + 1), GUITARRA)?.cuerda).toBe(5)
    expect(leerAfinador(hzDeMidi(LA_GRAVE + 4), GUITARRA)?.cuerda).toBe(4)
  })

  it('en un empate entre dos cuerdas gana la más aguda', () => {
    expect(leerAfinador(hzDeMidi(57), GUITARRA)?.cuerda).toBe(2)
  })

  it('redondea igual por encima y por debajo', () => {
    const centsDe = (cents: number) => leerAfinador(conCents(LA_GRAVE, cents), GUITARRA)!.cents

    expect([5.5, 20.5].map(centsDe)).toEqual([-5.5, -20.5].map((cents) => -centsDe(cents)))
  })

  it.each([0, -10, Number.NaN])('una frecuencia de %s no da lectura', (hz) => {
    expect(leerAfinador(hz, GUITARRA)).toBeNull()
  })
})

describe('leerAfinador, modo por cuerda', () => {
  it('compara con la cuerda elegida aunque suene otra', () => {
    expect(leerAfinador(hzDeMidi(LA_GRAVE), GUITARRA, 6)).toMatchObject({ cuerda: 6, cents: 500, estado: 'agudaBastante' })
  })

  it.each([0, 7, -1, 2.5, Number.NaN])('una cuerda %s que no existe no da lectura', (cuerda) => {
    expect(leerAfinador(hzDeMidi(LA_GRAVE), GUITARRA, cuerda)).toBeNull()
  })
})

describe('estadoDeCents', () => {
  it.each([
    [0, 'afinada'],
    [5, 'afinada'],
    [-5, 'afinada'],
    [-6, 'unPocoGrave'],
    [-20, 'unPocoGrave'],
    [-21, 'graveBastante'],
    [6, 'unPocoAguda'],
    [20, 'unPocoAguda'],
    [21, 'agudaBastante'],
  ])('%s cents → %s', (cents, estado) => {
    expect(estadoDeCents(cents)).toBe(estado)
  })
})

describe('posicionEnEscala', () => {
  it.each([
    [-50, 0],
    [0, 0.5],
    [25, 0.75],
    [50, 1],
    [-300, 0],
    [300, 1],
  ])('%s cents → %s', (cents, posicion) => {
    expect(posicionEnEscala(cents)).toBe(posicion)
  })
})
