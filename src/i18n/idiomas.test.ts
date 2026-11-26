import { describe, expect, it } from 'vitest'
import { ESPACIOS, IDIOMA_POR_DEFECTO, IDIOMAS, idiomaEnUso, iniciarIdiomas } from './idiomas.ts'

type Textos = { [clave: string]: string | Textos }

const ficheros = import.meta.glob<Textos>('../../locales/*/*.json', { eager: true, import: 'default' })

const NOMBRE_DEL_IDIOMA = { es: 'Español', ca: 'Català', en: 'English' } as const

function idiomaDeRuta(ruta: string): string {
  const idioma = /\/locales\/(?<idioma>[^/]+)\//.exec(ruta)?.groups?.idioma
  if (!idioma) throw new Error(`Ruta de textos inesperada: ${ruta}`)
  return idioma
}

function textosDe(idioma: string, espacio: string): Textos {
  const textos = ficheros[`../../locales/${idioma}/${espacio}.json`]
  if (!textos) throw new Error(`Falta locales/${idioma}/${espacio}.json`)
  return textos
}

function clavesPlanas(textos: Textos, prefijo = ''): string[] {
  return Object.entries(textos).flatMap(([clave, valor]) =>
    typeof valor === 'string' ? [`${prefijo}${clave}`] : clavesPlanas(valor, `${prefijo}${clave}.`),
  )
}

function valoresPlanos(textos: Textos): string[] {
  return Object.values(textos).flatMap((valor) => (typeof valor === 'string' ? [valor] : valoresPlanos(valor)))
}

describe('textos de la app', () => {
  it.each(ESPACIOS)('el espacio %s existe en los tres idiomas', (espacio) => {
    for (const idioma of IDIOMAS) {
      expect(() => textosDe(idioma, espacio)).not.toThrow()
    }
  })

  it.each(IDIOMAS.filter((idioma) => idioma !== IDIOMA_POR_DEFECTO))(
    '%s tiene exactamente las mismas claves que el español',
    (idioma) => {
      for (const espacio of ESPACIOS) {
        const esperadas = clavesPlanas(textosDe(IDIOMA_POR_DEFECTO, espacio)).sort()
        expect(clavesPlanas(textosDe(idioma, espacio)).sort()).toEqual(esperadas)
      }
    },
  )

  it.each(IDIOMAS)('ningún texto en %s está vacío', (idioma) => {
    for (const espacio of ESPACIOS) {
      expect(valoresPlanos(textosDe(idioma, espacio)).every((texto) => texto.trim().length > 0)).toBe(true)
    }
  })

  it('no hay ficheros de idiomas que la app no conozca', () => {
    const idiomasEnDisco = new Set(Object.keys(ficheros).map(idiomaDeRuta))
    expect([...idiomasEnDisco].sort()).toEqual([...IDIOMAS].sort())
  })
})

describe('iniciarIdiomas', () => {
  it.each(IDIOMAS)('carga los textos de %s cuando se pide', async (idioma) => {
    const instancia = await iniciarIdiomas(idioma)

    expect(instancia.hasResourceBundle(idioma, ESPACIOS[0])).toBe(true)
    expect(instancia.t('idioma.nombre')).toBe(NOMBRE_DEL_IDIOMA[idioma])
    expect(idiomaEnUso(instancia)).toBe(idioma)
  })

  it('cae al español con un idioma no soportado', async () => {
    const instancia = await iniciarIdiomas('fr')

    expect(instancia.t('idioma.nombre')).toBe(NOMBRE_DEL_IDIOMA.es)
    expect(idiomaEnUso(instancia)).toBe(IDIOMA_POR_DEFECTO)
  })

  it('reduce una variante regional a su idioma', async () => {
    const instancia = await iniciarIdiomas('ca-ES')

    expect(instancia.t('idioma.nombre')).toBe(NOMBRE_DEL_IDIOMA.ca)
    expect(idiomaEnUso(instancia)).toBe('ca')
  })
})
