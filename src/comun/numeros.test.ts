import { describe, expect, it } from 'vitest'
import { enRango, enteroEnRango, PORCENTAJE } from './numeros.ts'

describe('numeros', () => {
  it('el porcentaje completo es 100', () => {
    expect(PORCENTAJE).toBe(100)
  })

  it.each<[unknown, boolean]>([
    [0, true],
    [10, true],
    [5.5, true],
    [-0.1, false],
    [10.1, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
    ['5', false],
    [undefined, false],
  ])('enRango(%s, 0, 10) → %s', (valor, esperado) => {
    expect(enRango(valor, 0, 10)).toBe(esperado)
  })

  it.each<[unknown, boolean]>([
    [0, true],
    [10, true],
    [5.5, false],
    [11, false],
    ['5', false],
    [null, false],
  ])('enteroEnRango(%s, 0, 10) → %s', (valor, esperado) => {
    expect(enteroEnRango(valor, 0, 10)).toBe(esperado)
  })
})
