import { describe, expect, it } from 'vitest'
import type { ListaNotas } from '../data/esquema.ts'
import { nombreCientifico, nombreNota, posicionesDeLeccion } from './notas.ts'

const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si']

function lista(notas: [cuerda: number, traste: number, midi: number][]): ListaNotas {
  return {
    id: 'x',
    tempo: [{ pulso: 0, ppm: 60 }],
    compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
    notas: notas.map(([cuerda, traste, midi], i) => ({ i, midi, inicio: i, duracion: 1, compas: 1, cuerda, traste })),
  }
}

describe('nombreNota', () => {
  it.each([
    [64, 'Mi'],
    [65, 'Fa'],
    [67, 'Sol'],
    [59, 'Si'],
    [55, 'Sol'],
    [60, 'Do'],
    [61, 'Do♯'],
  ])('%s es %s', (midi, nombre) => {
    expect(nombreNota(midi, NOMBRES)).toBe(nombre)
  })
})

describe('nombreCientifico', () => {
  it.each([
    [45, 'A2'],
    [40, 'E2'],
    [64, 'E4'],
    [60, 'C4'],
    [61, 'C♯4'],
    [0, 'C-1'],
  ])('MIDI %s → %s', (midi, nombre) => {
    expect(nombreCientifico(midi)).toBe(nombre)
  })
})

describe('posicionesDeLeccion', () => {
  it('quita repetidas y ordena de grave a agudo', () => {
    const posiciones = posicionesDeLeccion([
      lista([
        [1, 3, 67],
        [1, 0, 64],
        [1, 3, 67],
      ]),
      lista([[2, 0, 59]]),
    ])

    expect(posiciones).toEqual([
      { cuerda: 2, traste: 0, midi: 59 },
      { cuerda: 1, traste: 0, midi: 64 },
      { cuerda: 1, traste: 3, midi: 67 },
    ])
  })

  it('ignora notas sin cuerda (piano)', () => {
    const sinCuerda: ListaNotas = { ...lista([]), notas: [{ i: 0, midi: 60, inicio: 0, duracion: 1, compas: 1 }] }

    expect(posicionesDeLeccion([sinCuerda])).toEqual([])
  })
})
