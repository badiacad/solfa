import { describe, expect, it } from 'vitest'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { puntoDebilPrincipal } from './puntoDebil.ts'

const GUITARRA = AFINACION_ESTANDAR.gtr ?? []
const punto = (tipo: string, elemento: string, veces: number, ultimaVez = '2026-12-01T10:00:00.000Z') => ({
  tipo: tipo as 'nota',
  elemento,
  veces,
  ultimaVez,
})

describe('puntoDebilPrincipal (R-STAT-3)', () => {
  it('sin puntos no hay principal', () => {
    expect(puntoDebilPrincipal([], GUITARRA)).toBeUndefined()
  })

  it('traduce c1t1 a Fa (MIDI 65) en la cuerda 1', () => {
    expect(puntoDebilPrincipal([punto('nota', 'c1t1', 3)], GUITARRA)).toEqual({ nota: 65, cuerda: 1, tipo: 'nota' })
  })

  it('elige el de más veces', () => {
    const r = puntoDebilPrincipal([punto('nota', 'c1t1', 3), punto('ritmo', 'c2t0', 4)], GUITARRA)
    expect(r).toEqual({ nota: 59, cuerda: 2, tipo: 'ritmo' })
  })

  it('a igualdad de veces, el más reciente', () => {
    const r = puntoDebilPrincipal(
      [punto('nota', 'c1t1', 3, '2026-12-01T10:00:00.000Z'), punto('octava', 'c3t0', 3, '2026-12-02T10:00:00.000Z')],
      GUITARRA,
    )
    expect(r).toEqual({ nota: 55, cuerda: 3, tipo: 'octava' })
  })

  it('ignora formatos inválidos, cuerdas inexistentes y tipos no mostrados', () => {
    const r = puntoDebilPrincipal(
      [punto('nota', 'x', 9), punto('nota', 'c01t1', 9), punto('nota', 'c1t99999999999999999999', 9), punto('nota', 'c9t1', 9), punto('afinacion', 'c1t1', 9), punto('nota', 'c4t2', 3)],
      GUITARRA,
    )
    expect(r).toEqual({ nota: 52, cuerda: 4, tipo: 'nota' })
  })

  it('si todos son inválidos, no hay principal', () => {
    expect(puntoDebilPrincipal([punto('nota', 'c1', 5)], GUITARRA)).toBeUndefined()
  })
})
