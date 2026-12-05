import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import type { Elemento, ListaNotas } from '../../data/esquema.ts'
import { compasDeLista, construirObra, detalleObra } from './detalleObra.ts'

const t = ((clave: string, opciones?: { numero: number }) => `${clave}:${opciones?.numero}`) as unknown as TFunction

describe('detalleObra', () => {
  it('con lección y compás los une con un punto medio', () => {
    expect(detalleObra(t, { leccion: 5, compas: '4/4' })).toBe('repertorio.desdeLeccion:5 · 4/4')
  })

  it('sin lección deja solo el compás', () => {
    expect(detalleObra(t, { leccion: undefined, compas: '3/4' })).toBe('3/4')
  })

  it('sin compás deja solo la lección', () => {
    expect(detalleObra(t, { leccion: 3, compas: undefined })).toBe('repertorio.desdeLeccion:3')
  })

  it('sin nada devuelve vacío', () => {
    expect(detalleObra(t, { leccion: undefined, compas: undefined })).toBe('')
  })
})

describe('compasDeLista', () => {
  it('usa el primer compás', () => {
    const lista = { compas: [{ pulso: 0, numerador: 6, denominador: 8 }] } as ListaNotas
    expect(compasDeLista(lista)).toBe('6/8')
  })

  it('sin lista o sin compases es undefined', () => {
    expect(compasDeLista(undefined)).toBeUndefined()
    expect(compasDeLista({ compas: [] } as unknown as ListaNotas)).toBeUndefined()
  })
})

describe('construirObra', () => {
  const elemento = { id: 'obra.oda.gtr', tipo: 'obra', listaNotas: 'x' } as Elemento

  it('sin lección, lista ni progreso rellena los valores por defecto', () => {
    expect(construirObra(elemento, undefined, undefined, undefined)).toEqual({
      id: 'obra.oda.gtr',
      nombre: 'oda',
      leccion: undefined,
      compas: undefined,
      estrellas: 0,
      fuente: '',
      licencia: '',
    })
  })
})
