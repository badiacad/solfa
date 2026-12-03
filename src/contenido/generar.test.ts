import { describe, expect, it } from 'vitest'
import { generarListaNotas, type EjercicioFuente } from './generar.ts'

const fuente: EjercicioFuente = {
  id: 'gtr.g1.e99',
  ppm: 72,
  compas: { numerador: 4, denominador: 4 },
  notas: [
    [1, 0, 1], // Mi4
    [1, 1, 1], // Fa4
    [1, 3, 2], // Sol4, blanca
    [2, 0, 2], // Si3, empieza el compás 2
    [3, 0, 2], // Sol3
  ],
}

describe('generarListaNotas', () => {
  it('calcula el MIDI con la afinación estándar de la guitarra', () => {
    const lista = generarListaNotas(fuente, 'gtr')

    expect(lista.notas.map((nota) => nota.midi)).toEqual([64, 65, 67, 59, 55])
  })

  it('coloca cada nota en su pulso y su compás', () => {
    const lista = generarListaNotas(fuente, 'gtr')

    expect(lista.notas.map((nota) => nota.inicio)).toEqual([0, 1, 2, 4, 6])
    expect(lista.notas.map((nota) => nota.compas)).toEqual([1, 1, 1, 2, 2])
    expect(lista.notas.map((nota) => nota.i)).toEqual([0, 1, 2, 3, 4])
  })

  it('guarda el tempo y el compás desde el pulso 0', () => {
    const lista = generarListaNotas(fuente, 'gtr')

    expect(lista.tempo).toEqual([{ pulso: 0, ppm: 72 }])
    expect(lista.compas).toEqual([{ pulso: 0, numerador: 4, denominador: 4 }])
  })

  it('cuenta compases de 6/8 en negras (3 por compás)', () => {
    const lista = generarListaNotas({ ...fuente, compas: { numerador: 6, denominador: 8 } }, 'gtr')

    expect(lista.notas.map((nota) => nota.compas)).toEqual([1, 1, 1, 2, 3])
  })

  it('usa la afinación del bajo', () => {
    const lista = generarListaNotas({ ...fuente, notas: [[4, 0, 1]] }, 'baj')

    expect(lista.notas[0]?.midi).toBe(28)
  })

  it('falla con una cuerda que no existe', () => {
    expect(() => generarListaNotas({ ...fuente, notas: [[7, 0, 1]] }, 'gtr')).toThrow('cuerda 7')
  })

  it('falla con un compás que no tiene un número entero de pulsos', () => {
    expect(() => generarListaNotas({ ...fuente, compas: { numerador: 5, denominador: 8 } }, 'gtr')).toThrow(
      'no tiene un número entero de pulsos',
    )
  })

  it('falla con la cuerda 0', () => {
    expect(() => generarListaNotas({ ...fuente, notas: [[0, 0, 1]] }, 'gtr')).toThrow('cuerda 0')
  })

  it('falla con un instrumento que no es de cuerda', () => {
    expect(() => generarListaNotas(fuente, 'pno')).toThrow('no es un instrumento de cuerda')
  })
})
