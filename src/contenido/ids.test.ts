import { describe, expect, it } from 'vitest'
import { FORMATO_ELEMENTO_PUNTO_DEBIL, instrumentoDeId, nombreDeObra, paqueteDe, revisarIds, tipoDeId } from './ids.ts'

describe('tipoDeId', () => {
  it.each([
    ['gtr.g1', 'paquete'],
    ['gtr.g1.l03', 'leccion'],
    ['baj.g8.e12', 'ejercicio'],
    ['obra.greensleeves.gtr', 'obra'],
    ['obra.oda-alegria-2.pno', 'obra'],
    ['pno.g2.prueba', 'pruebaNivel'],
  ] as const)('%s es un %s', (id, tipo) => {
    expect(tipoDeId(id)).toBe(tipo)
  })

  it.each(['gtr.g9.l01', 'gtr.g0.l01', 'gtr.g1.l100', 'ee1', `gtr.g1.l01${'x'.repeat(100)}`, 'gtr.g1.l3', 'uke.g1.l01', 'GTR.g1.l01', 'gtr.g1.x01', 'obra.Greensleeves.gtr', '', 'gtr.g1.l01 '])(
    'rechaza %j',
    (id) => {
      expect(tipoDeId(id)).toBeNull()
    },
  )
})

describe('paqueteDe', () => {
  it.each([
    ['gtr.g1.l03', 'gtr.g1'],
    ['gtr.g1.e07', 'gtr.g1'],
    ['voz.g3.prueba', 'voz.g3'],
  ])('%s pertenece a %s', (id, paquete) => {
    expect(paqueteDe(id)).toBe(paquete)
  })

  it.each(['obra.greensleeves.gtr', 'gtr.g1', 'no-es-un-id'])('%s no tiene paquete por su id', (id) => {
    expect(paqueteDe(id)).toBeNull()
  })
})

describe('revisarIds', () => {
  it('acepta un catálogo correcto', () => {
    expect(revisarIds(['gtr.g1.l01', 'gtr.g1.e01'], ['gtr.g1.l01'])).toEqual([])
  })

  it('detecta repetidos', () => {
    expect(revisarIds(['gtr.g1.e01', 'gtr.g1.e01'])).toEqual(['Repetido: gtr.g1.e01'])
  })

  it('detecta formas no válidas', () => {
    expect(revisarIds(['gtr.g1.e1'])).toEqual(['Forma no válida: gtr.g1.e1'])
  })

  it('detecta un id que desaparece sin estar en retirados', () => {
    expect(revisarIds(['gtr.g1.e01'], ['gtr.g1.e01', 'gtr.g1.e02'])).toEqual([
      'Desaparece sin estar en retirados: gtr.g1.e02',
    ])
  })

  it('detecta un id retirado que sigue en el catálogo', () => {
    expect(revisarIds(['gtr.g1.e01'], ['gtr.g1.e01'], ['gtr.g1.e01'])).toEqual([
      'Retirado pero sigue en el catálogo: gtr.g1.e01',
    ])
  })

  it('acepta un id retirado con aviso', () => {
    expect(revisarIds(['gtr.g1.e01'], ['gtr.g1.e01', 'gtr.g1.e02'], ['gtr.g1.e02'])).toEqual([])
  })
})

describe('instrumentoDeId', () => {
  it.each([
    ['gtr.g1', 'gtr'],
    ['gtr.g1.l03', 'gtr'],
    ['baj.g8.e12', 'baj'],
    ['pno.g2.prueba', 'pno'],
    ['obra.greensleeves.voz', 'voz'],
    ['obra.oda-alegria.pno', 'pno'],
  ])('%s es de %s', (id, instrumento) => {
    expect(instrumentoDeId(id)).toBe(instrumento)
  })

  it.each(['', 'obra.x', 'gtr.g9.e01', 'tuba.g1.e01', `obra.${'a'.repeat(100)}.gtr`])('%j no es del catálogo', (id) => {
    expect(instrumentoDeId(id)).toBeNull()
  })
})

describe('nombreDeObra', () => {
  it.each([
    ['obra.greensleeves.gtr', 'greensleeves'],
    ['obra.oda-alegria-2.pno', 'oda-alegria-2'],
  ])('%s se llama %s', (id, nombre) => {
    expect(nombreDeObra(id)).toBe(nombre)
  })

  it.each(['', 'obra.x', 'gtr.g1.e01', 'gtr.g1'])('%j no es una obra', (id) => {
    expect(nombreDeObra(id)).toBeNull()
  })
})

describe('FORMATO_ELEMENTO_PUNTO_DEBIL', () => {
  it.each(['c1t0', 'c6t12', 'c99t99'])('acepta %s', (elemento) => {
    expect(FORMATO_ELEMENTO_PUNTO_DEBIL.test(elemento)).toBe(true)
  })

  it.each(['c0t1', 'c1t01', 'c100t1', 'c1t100', 'c1t', 'x1t1', `c1t${'9'.repeat(100)}`])('rechaza %s', (elemento) => {
    expect(FORMATO_ELEMENTO_PUNTO_DEBIL.test(elemento)).toBe(false)
  })
})
