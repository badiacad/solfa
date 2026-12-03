import { describe, expect, it } from 'vitest'
import { LECCIONES } from '../../../content/gtr/g1/paquete.ts'
import type { ProgresoElemento } from '../../data/esquema.ts'
import { resumirTemario } from './resumen.ts'

function progreso(elemento: string, mejoresEstrellas: number): ProgresoElemento {
  return { elemento, instrumento: 'gtr', mejorPuntuacion: 0, mejoresEstrellas, superado: mejoresEstrellas >= 2, cambiadoEn: '' }
}

describe('resumirTemario', () => {
  it('sin progreso, la primera lección está en curso y las demás bloqueadas', () => {
    const resumen = resumirTemario(LECCIONES, [], [])

    expect(resumen.lecciones.map((l) => l.estado)).toEqual(['abierta', 'bloqueada', 'bloqueada', 'bloqueada', 'bloqueada', 'bloqueada', 'bloqueada', 'bloqueada', 'bloqueada'])
    expect(resumen.enCurso?.leccion.id).toBe('gtr.g1.l01')
    expect(resumen.superadas).toBe(0)
  })

  it('ordena por el orden de la lección aunque lleguen desordenadas', () => {
    const resumen = resumirTemario([...LECCIONES].reverse(), [], [])

    expect(resumen.lecciones.map((l) => l.leccion.orden)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('las estrellas de una lección son las del ejercicio con menos', () => {
    const resumen = resumirTemario(LECCIONES, [], [progreso('gtr.g1.e01', 3), progreso('gtr.g1.e02', 1), progreso('gtr.g1.e03', 2)])

    expect(resumen.lecciones[0]?.estrellas).toBe(1)
    expect(resumen.lecciones[1]?.estrellas).toBe(0)
  })

  it('cuenta las superadas y abre la siguiente', () => {
    const resumen = resumirTemario(LECCIONES, [{ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true }], [])

    expect(resumen.superadas).toBe(1)
    expect(resumen.enCurso?.leccion.id).toBe('gtr.g1.l02')
  })

  it('una lección sin ejercicios tiene 0 estrellas', () => {
    const vacia = { ...LECCIONES[0]!, elementos: [] }

    expect(resumirTemario([vacia], [], []).lecciones[0]?.estrellas).toBe(0)
  })

  it('con todo superado no hay lección en curso', () => {
    const todas = LECCIONES.map((l) => ({ leccion: l.id, instrumento: 'gtr' as const, superada: true }))

    expect(resumirTemario(LECCIONES, todas, []).enCurso).toBeUndefined()
  })
})
