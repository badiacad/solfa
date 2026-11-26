import { describe, expect, it } from 'vitest'
import { LECCIONES } from '../../../content/gtr/g1/paquete.ts'
import type { ProgresoElemento } from '../../data/esquema.ts'
import { siguienteEjercicio } from './siguiente.ts'

const leccion1 = LECCIONES[0]!

function progreso(entradas: [string, number][]): Map<string, ProgresoElemento> {
  return new Map(
    entradas.map(([elemento, mejoresEstrellas]) => [
      elemento,
      { elemento, instrumento: 'gtr', mejorPuntuacion: 0, mejoresEstrellas, superado: mejoresEstrellas >= 2, cambiadoEn: '' },
    ]),
  )
}

describe('siguienteEjercicio', () => {
  it('sin progreso, el primero', () => {
    expect(siguienteEjercicio(leccion1, new Map())).toBe('gtr.g1.e01')
  })

  it('con el primero en el objetivo, el segundo', () => {
    expect(siguienteEjercicio(leccion1, progreso([['gtr.g1.e01', 2]]))).toBe('gtr.g1.e02')
  })

  it('salta uno por debajo del objetivo aunque los siguientes estén bien', () => {
    expect(siguienteEjercicio(leccion1, progreso([['gtr.g1.e01', 3], ['gtr.g1.e02', 1], ['gtr.g1.e03', 3]]))).toBe('gtr.g1.e02')
  })

  it('con todo en el objetivo, vuelve al primero para repasar', () => {
    expect(siguienteEjercicio(leccion1, progreso([['gtr.g1.e01', 2], ['gtr.g1.e02', 3], ['gtr.g1.e03', 2]]))).toBe('gtr.g1.e01')
  })

  it('una lección sin ejercicios no tiene siguiente', () => {
    expect(siguienteEjercicio({ ...leccion1, elementos: [] }, new Map())).toBeUndefined()
  })
})
