import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { guardarAjustes, leerAjustes, primerUsoHecho } from './ajustes.ts'
import { crearBase, type BaseSolfa } from './base.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-ajustes-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

describe('ajustes', () => {
  it('sin nada guardado devuelve los valores por defecto', async () => {
    expect(await leerAjustes(baseDePrueba())).toEqual({
      idioma: undefined,
      instrumento: undefined,
      itinerario: undefined,
      objetivoDiario: 15,
      tema: 'auto',
    })
  })

  it('guarda y lee los ajustes con su fecha de cambio', async () => {
    const base = baseDePrueba()
    const ahora = new Date('2026-11-26T10:00:00.000Z')

    await guardarAjustes(base, { idioma: 'ca', instrumento: 'gtr', itinerario: 'graduados', objetivoDiario: 30 }, ahora)

    expect(await leerAjustes(base)).toMatchObject({ idioma: 'ca', instrumento: 'gtr', itinerario: 'graduados', objetivoDiario: 30 })
    expect(await base.ajustes.get('idioma')).toEqual({ clave: 'idioma', valor: 'ca', cambiadoEn: ahora.toISOString() })
  })

  it('un valor guardado no válido se sustituye por el de por defecto', async () => {
    const base = baseDePrueba()
    await base.ajustes.bulkPut([
      { clave: 'objetivoDiario', valor: 999, cambiadoEn: '2026-11-26T10:00:00.000Z' },
      { clave: 'tema', valor: '<script>', cambiadoEn: '2026-11-26T10:00:00.000Z' },
      { clave: 'idioma', valor: 'fr', cambiadoEn: '2026-11-26T10:00:00.000Z' },
    ])

    expect(await leerAjustes(base)).toMatchObject({ objetivoDiario: 15, tema: 'auto', idioma: undefined })
  })

  it('rechaza guardar un valor no válido sin guardar nada', async () => {
    const base = baseDePrueba()

    await expect(guardarAjustes(base, { idioma: 'es', objetivoDiario: 7 as never })).rejects.toThrow(RangeError)
    expect(await base.ajustes.count()).toBe(0)
  })

  it('el primer uso está hecho con idioma, instrumento e itinerario', async () => {
    const base = baseDePrueba()
    expect(primerUsoHecho(await leerAjustes(base))).toBe(false)

    await guardarAjustes(base, { idioma: 'es', instrumento: 'gtr', itinerario: 'graduados' })

    expect(primerUsoHecho(await leerAjustes(base))).toBe(true)
  })
})
