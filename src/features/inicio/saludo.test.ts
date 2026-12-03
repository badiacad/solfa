import { describe, expect, it } from 'vitest'
import { saludoDeHora } from './saludo.ts'

describe('saludoDeHora', () => {
  it.each([
    [0, 'noche'],
    [5, 'noche'],
    [6, 'manana'],
    [13, 'manana'],
    [14, 'tarde'],
    [20, 'tarde'],
    [21, 'noche'],
    [23, 'noche'],
  ])('a las %s es %s', (hora, saludo) => {
    expect(saludoDeHora(hora)).toBe(saludo)
  })
})
