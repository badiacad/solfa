import { describe, expect, it } from 'vitest'
import { estadosLecciones, leccionSuperada } from './progreso.ts'

describe('leccionSuperada (R-PROG-1, R-PROG-2)', () => {
  it('se supera con el objetivo en todos los ejercicios', () => {
    expect(leccionSuperada(2, [2, 3, 2])).toBe(true)
  })

  it('no se supera si un ejercicio no llega', () => {
    expect(leccionSuperada(2, [3, 1, 3])).toBe(false)
  })

  it('un ejercicio sin intento cuenta como 0 estrellas', () => {
    expect(leccionSuperada(2, [3, undefined, 3])).toBe(false)
  })

  it('una lección sin ejercicios no se supera', () => {
    expect(leccionSuperada(2, [])).toBe(false)
  })

  it.each([0, -1, 4, 1.5, Number.NaN])('rechaza el objetivo %s', (objetivo) => {
    expect(() => leccionSuperada(objetivo, [3])).toThrow(RangeError)
  })

  it.each([Number.POSITIVE_INFINITY, 99, Number.NaN, -2])('unas estrellas guardadas no válidas (%s) cuentan como 0', (estrellas) => {
    expect(leccionSuperada(1, [estrellas])).toBe(false)
  })

  it('con objetivo ★★★ hacen falta tres estrellas en todos', () => {
    expect(leccionSuperada(3, [3, 3])).toBe(true)
    expect(leccionSuperada(3, [3, 2])).toBe(false)
  })
})

describe('estadosLecciones (R-PROG-1)', () => {
  const orden = ['gtr.g1.l01', 'gtr.g1.l02', 'gtr.g1.l03', 'gtr.g1.l04']

  it('al empezar solo está abierta la primera', () => {
    expect([...estadosLecciones(orden, new Set()).values()]).toEqual(['abierta', 'bloqueada', 'bloqueada', 'bloqueada'])
  })

  it('superar una lección abre la siguiente (maqueta P5)', () => {
    const estados = estadosLecciones(orden, new Set(['gtr.g1.l01', 'gtr.g1.l02']))

    expect([...estados.values()]).toEqual(['superada', 'superada', 'abierta', 'bloqueada'])
  })

  it('un id repetido no cambia el estado de la lección abierta', () => {
    const estados = estadosLecciones(['gtr.g1.l01', 'gtr.g1.l01', 'gtr.g1.l02'], new Set())

    expect([...estados.entries()]).toEqual([
      ['gtr.g1.l01', 'abierta'],
      ['gtr.g1.l02', 'bloqueada'],
    ])
  })

  it('una lección superada por prueba de nivel sigue superada aunque la anterior no lo esté', () => {
    const estados = estadosLecciones(orden, new Set(['gtr.g1.l03']))

    expect([...estados.values()]).toEqual(['abierta', 'bloqueada', 'superada', 'bloqueada'])
  })
})
