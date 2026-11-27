import { describe, expect, it } from 'vitest'
import { consejoDe } from './consejo.ts'

const SOL = 67
const FA = 65
const MI = 64

describe('consejoDe', () => {
  it('Fa en vez de Sol: sube dos trastes (la maqueta)', () => {
    expect(consejoDe(SOL, FA)).toEqual({ tipo: 'subir', trastes: 2 })
  })

  it('Sol en vez de Mi: baja tres trastes', () => {
    expect(consejoDe(MI, SOL)).toEqual({ tipo: 'bajar', trastes: 3 })
  })

  it('la misma nota una octava por debajo o por encima', () => {
    expect(consejoDe(MI, MI - 12)).toEqual({ tipo: 'octavaMasAguda' })
    expect(consejoDe(MI, MI + 12)).toEqual({ tipo: 'octavaMasGrave' })
  })

  it.each([
    [4, { tipo: 'subir', trastes: 4 }],
    [-4, { tipo: 'bajar', trastes: 4 }],
    [5, { tipo: 'otra' }],
    [24, { tipo: 'otra' }],
  ])('a %s semitonos: %j', (diferencia, consejo) => {
    expect(consejoDe(MI + diferencia, MI)).toEqual(consejo)
  })

  it('muy lejos: solo dice qué ha sonado', () => {
    expect(consejoDe(MI, MI + 7)).toEqual({ tipo: 'otra' })
  })

  it('la misma nota no da consejo de trastes', () => {
    expect(consejoDe(MI, MI)).toEqual({ tipo: 'otra' })
  })
})
