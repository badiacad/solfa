import { describe, expect, it } from 'vitest'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { revisarListaNotas } from './listaNotas.ts'

/** Mi, Fa y Sol en la primera cuerda (traste 0, 1 y 3), negras a 72 ppm en 4/4. */
function listaValida(): ListaNotas {
  return {
    id: 'gtr.g1.e01',
    tempo: [{ pulso: 0, ppm: 72 }],
    compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
    notas: [
      { i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 },
      { i: 1, midi: 65, inicio: 1, duracion: 1, compas: 1, cuerda: 1, traste: 1 },
      { i: 2, midi: 67, inicio: 2, duracion: 1, compas: 1, cuerda: 1, traste: 3 },
    ],
  }
}

function conNota(cambio: Partial<NotaEsperada>, posicion = 1): ListaNotas {
  const lista = listaValida()
  const nota = lista.notas[posicion]
  if (!nota) throw new Error('posición fuera de la lista')
  lista.notas[posicion] = { ...nota, ...cambio }
  return lista
}

type CasoMapa = [caso: string, cambio: Partial<ListaNotas>, problema: string]

describe('revisarListaNotas', () => {
  it('acepta una lista de guitarra válida', () => {
    expect(revisarListaNotas(listaValida(), 'gtr')).toEqual([])
  })

  it.each([
    ['midi 0', { midi: 0 }],
    ['midi 127', { midi: 127 }],
    ['cuerda 6', { cuerda: 6 }],
    ['traste 24', { traste: 24 }],
  ] as const)('acepta el borde %s', (_caso, cambio) => {
    expect(revisarListaNotas(conNota(cambio), 'gtr')).toEqual([])
  })

  it.each([
    ['midi por encima de 127', { midi: 128 }, 'nota 1: midi 128 fuera de 0–127'],
    ['midi negativo', { midi: -1 }, 'nota 1: midi -1 fuera de 0–127'],
    ['midi no entero', { midi: 64.5 }, 'nota 1: midi 64.5 fuera de 0–127'],
    ['midi NaN', { midi: Number.NaN }, 'nota 1: midi NaN fuera de 0–127'],
    ['duración cero', { duracion: 0 }, 'nota 1: la duración debe ser mayor que 0'],
    ['duración infinita', { duracion: Number.POSITIVE_INFINITY }, 'nota 1: la duración debe ser mayor que 0'],
    ['compás cero', { compas: 0 }, 'nota 1: compás 0 no válido'],
    ['cuerda 7 en guitarra', { cuerda: 7 }, 'nota 1: cuerda 7 fuera de 1–6'],
    ['cuerda 0', { cuerda: 0 }, 'nota 1: cuerda 0 fuera de 1–6'],
    ['traste 25', { traste: 25 }, 'nota 1: traste 25 fuera de 0–24'],
    ['traste negativo', { traste: -1 }, 'nota 1: traste -1 fuera de 0–24'],
    ['índice desordenado', { i: 5 }, 'nota 1: el índice es 5 y debería ser 1'],
  ] as const)('detecta %s', (_caso, cambio, problema) => {
    expect(revisarListaNotas(conNota(cambio), 'gtr')).toEqual([problema])
  })

  it('detecta un inicio negativo, que además rompe el orden', () => {
    expect(revisarListaNotas(conNota({ inicio: -1 }), 'gtr')).toEqual([
      'nota 1: el inicio debe ser un número ≥ 0',
      'nota 1: empieza antes que la anterior; las notas deben ir en orden',
    ])
  })

  it('detecta un inicio NaN', () => {
    expect(revisarListaNotas(conNota({ inicio: Number.NaN }), 'gtr')).toContain(
      'nota 1: el inicio debe ser un número ≥ 0',
    )
  })

  it('detecta una nota sin cuerda en guitarra', () => {
    expect(revisarListaNotas(conNota({ cuerda: undefined }), 'gtr')).toEqual([
      'nota 1: cuerda undefined fuera de 1–6',
    ])
  })

  it('detecta notas fuera de orden', () => {
    expect(revisarListaNotas(conNota({ inicio: 3 }), 'gtr')).toEqual([
      'nota 2: empieza antes que la anterior; las notas deben ir en orden',
    ])
  })

  it('acepta un acorde: dos notas con el mismo inicio', () => {
    const lista = listaValida()
    lista.notas = [
      { i: 0, midi: 52, inicio: 0, duracion: 2, compas: 1, cuerda: 4, traste: 2, acorde: 'a1' },
      { i: 1, midi: 55, inicio: 0, duracion: 2, compas: 1, cuerda: 3, traste: 0, acorde: 'a1' },
    ]

    expect(revisarListaNotas(lista, 'gtr')).toEqual([])
  })

  it('acepta varios cambios de tempo en orden', () => {
    const lista = { ...listaValida(), tempo: [{ pulso: 0, ppm: 72 }, { pulso: 8, ppm: 80 }, { pulso: 16, ppm: 96 }] }

    expect(revisarListaNotas(lista, 'gtr')).toEqual([])
  })

  it('en bajo admite solo 4 cuerdas', () => {
    expect(revisarListaNotas(listaValida(), 'baj')).toEqual([])
    expect(revisarListaNotas(conNota({ cuerda: 5 }), 'baj')).toEqual(['nota 1: cuerda 5 fuera de 1–4'])
  })

  it('en piano no pide cuerda ni traste', () => {
    const lista = listaValida()
    lista.notas = lista.notas.map(({ cuerda: _c, traste: _t, ...nota }) => ({ ...nota, mano: 'derecha' as const }))

    expect(revisarListaNotas(lista, 'pno')).toEqual([])
  })

  it('pide al menos una nota', () => {
    expect(revisarListaNotas({ ...listaValida(), notas: [] }, 'gtr')).toEqual(['La lista no tiene notas'])
  })

  it.each<CasoMapa>([
    ['tempo que no empieza en 0', { tempo: [{ pulso: 4, ppm: 72 }] }, 'El mapa de tempo debe empezar en el pulso 0'],
    ['tempo vacío', { tempo: [] }, 'El mapa de tempo debe empezar en el pulso 0'],
    ['tempo nulo', { tempo: [{ pulso: 0, ppm: 0 }] }, 'El tempo debe ser mayor que 0'],
    ['tempo negativo', { tempo: [{ pulso: 0, ppm: -60 }] }, 'El tempo debe ser mayor que 0'],
    ['tempo infinito', { tempo: [{ pulso: 0, ppm: Number.POSITIVE_INFINITY }] }, 'El tempo debe ser mayor que 0'],
    [
      'cambios de tempo desordenados',
      { tempo: [{ pulso: 0, ppm: 72 }, { pulso: 8, ppm: 80 }, { pulso: 4, ppm: 90 }] },
      'Los cambios de tempo deben ir en orden de pulso',
    ],
    [
      'pulso NaN en un cambio de tempo',
      { tempo: [{ pulso: 0, ppm: 72 }, { pulso: Number.NaN, ppm: 80 }] },
      'Los cambios de tempo deben ir en orden de pulso',
    ],
    ['sin compás', { compas: [] }, 'El mapa de compás debe empezar en el pulso 0'],
    [
      'numerador cero',
      { compas: [{ pulso: 0, numerador: 0, denominador: 4 }] },
      'El numerador del compás debe ser un entero positivo',
    ],
    [
      'denominador que no es potencia de 2',
      { compas: [{ pulso: 0, numerador: 4, denominador: 3 }] },
      'El denominador del compás debe ser 1, 2, 4, 8, 16…',
    ],
    [
      'cambios de compás desordenados',
      {
        compas: [
          { pulso: 0, numerador: 4, denominador: 4 },
          { pulso: 0, numerador: 3, denominador: 4 },
        ],
      },
      'Los cambios de compás deben ir en orden de pulso',
    ],
  ])('detecta %s', (_caso, cambio, problema) => {
    expect(revisarListaNotas({ ...listaValida(), ...cambio }, 'gtr')).toEqual([problema])
  })
})
