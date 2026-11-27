import { describe, expect, it } from 'vitest'
import { EJERCICIOS } from '../../content/gtr/g1/paquete.ts'
import { generarListaNotas } from '../contenido/generar.ts'
import type { ListaNotas } from '../data/esquema.ts'
import { listaValida } from './listaValida.ts'

const BUENA: ListaNotas = {
  id: 'x',
  tempo: [{ pulso: 0, ppm: 60 }],
  compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
  notas: [{ i: 0, midi: 64, inicio: 0, duracion: 2, compas: 1, cuerda: 1, traste: 0 }],
}

describe('listaValida', () => {
  it('las listas del grado 1 son válidas', () => {
    expect(EJERCICIOS.every((ejercicio) => listaValida(generarListaNotas(ejercicio, 'gtr')))).toBe(true)
  })

  it.each<[string, Partial<ListaNotas>]>([
    ['sin notas', { notas: [] }],
    ['sin tempo', { tempo: [] }],
    ['tempo infinito', { tempo: [{ pulso: 0, ppm: Number.POSITIVE_INFINITY }] }],
    ['sin compás', { compas: [] }],
    ['denominador 0', { compas: [{ pulso: 0, numerador: 4, denominador: 0 }] }],
    ['numerador no entero', { compas: [{ pulso: 0, numerador: 0.001, denominador: 4 }] }],
    ['nota con inicio NaN', { notas: [{ ...BUENA.notas[0]!, inicio: Number.NaN }] }],
    ['nota con duración 0', { notas: [{ ...BUENA.notas[0]!, duracion: 0 }] }],
    ['nota con midi decimal', { notas: [{ ...BUENA.notas[0]!, midi: 64.5 }] }],
  ])('%s no es válida', (_caso, cambio) => {
    expect(listaValida({ ...BUENA, ...cambio })).toBe(false)
  })

  it('una lista bien formada es válida', () => {
    expect(listaValida(BUENA)).toBe(true)
  })
})
