import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { guardarAjustes, leerAjustes, primerUsoHecho } from './ajustes.ts'
import { crearBase, type BaseSolfa } from './base.ts'
import { CLAVE_ESTADO_SINCRONIZACION } from './esquema.ts'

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
      volumenAcompanamiento: 70,
      sueneMiParte: false,
    })
  })

  it('guarda el volumen del acompañamiento (0 a 100, de 10 en 10) y «que suene mi parte»', async () => {
    const base = baseDePrueba()

    await guardarAjustes(base, { volumenAcompanamiento: 0, sueneMiParte: true })
    expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 0, sueneMiParte: true })
    await guardarAjustes(base, { volumenAcompanamiento: 100, sueneMiParte: false })
    expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 100, sueneMiParte: false })
  })

  it.each([
    ['volumenAcompanamiento', 75],
    ['volumenAcompanamiento', 110],
    ['volumenAcompanamiento', '70'],
    ['sueneMiParte', 'true'],
    ['sueneMiParte', 1],
  ])('el sonido no acepta %s = %j', async (clave, valor) => {
    const base = baseDePrueba()
    await base.ajustes.put({ clave, valor, cambiadoEn: '2026-11-26T10:00:00.000Z' })

    expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 70, sueneMiParte: false })
    await expect(guardarAjustes(base, { [clave]: valor } as never)).rejects.toThrow(RangeError)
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

  it('guardar ajustes marca la sincronización como pendiente y conserva lo anterior', async () => {
    const base = baseDePrueba()
    await base.sincronizacion.put({
      clave: CLAVE_ESTADO_SINCRONIZACION,
      pendiente: false,
      ultimaSincronizacion: '2026-12-01T00:00:00.000Z',
      ultimoError: 'red',
      cambiadoEn: '2026-12-01T00:00:00.000Z',
    })

    await guardarAjustes(base, { tema: 'oscuro' }, new Date('2026-12-02T00:00:00Z'))

    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual({
      clave: CLAVE_ESTADO_SINCRONIZACION,
      pendiente: true,
      ultimaSincronizacion: '2026-12-01T00:00:00.000Z',
      ultimoError: 'red',
      cambiadoEn: '2026-12-02T00:00:00.000Z',
    })
  })

  it('sin estado previo lo crea pendiente, y un ajuste no válido no lo toca', async () => {
    const base = baseDePrueba()
    await expect(guardarAjustes(base, { objetivoDiario: 7 as never })).rejects.toThrow(RangeError)
    expect(await base.sincronizacion.count()).toBe(0)

    await guardarAjustes(base, { tema: 'claro' })

    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true })
  })

  it('sin cambios definidos no guarda nada ni marca pendiente', async () => {
    const base = baseDePrueba()

    await guardarAjustes(base, {})
    await guardarAjustes(base, { tema: undefined })

    expect(await base.ajustes.count()).toBe(0)
    expect(await base.sincronizacion.count()).toBe(0)
  })

  it('devuelve si hubo cambios y solo escribe y marca pendiente las claves que cambian', async () => {
    const base = baseDePrueba()
    const antes = new Date('2026-12-01T00:00:00Z')
    const despues = new Date('2026-12-02T00:00:00Z')

    expect(await guardarAjustes(base, { tema: 'oscuro', idioma: 'es' }, antes)).toBe(true)
    await base.sincronizacion.put({ clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: false, cambiadoEn: antes.toISOString() })

    expect(await guardarAjustes(base, { tema: 'oscuro', idioma: 'es' }, despues)).toBe(false)
    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: false })
    expect(await base.ajustes.get('tema')).toMatchObject({ cambiadoEn: antes.toISOString() })

    expect(await guardarAjustes(base, { tema: 'oscuro', idioma: 'ca' }, despues)).toBe(true)
    expect(await base.ajustes.get('tema')).toMatchObject({ valor: 'oscuro', cambiadoEn: antes.toISOString() })
    expect(await base.ajustes.get('idioma')).toMatchObject({ valor: 'ca', cambiadoEn: despues.toISOString() })
    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true })
  })

  it('sin cambios definidos devuelve false', async () => {
    expect(await guardarAjustes(baseDePrueba(), {})).toBe(false)
  })

  it('el primer uso está hecho con idioma, instrumento e itinerario', async () => {
    const base = baseDePrueba()
    expect(primerUsoHecho(await leerAjustes(base))).toBe(false)

    await guardarAjustes(base, { idioma: 'es', instrumento: 'gtr', itinerario: 'graduados' })

    expect(primerUsoHecho(await leerAjustes(base))).toBe(true)
  })
})
