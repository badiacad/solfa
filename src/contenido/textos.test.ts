import { afterEach, describe, expect, it } from 'vitest'
import { LECCIONES } from '../../content/gtr/g1/paquete.ts'
import { IDIOMAS } from '../i18n/idiomas.ts'
import { nombreEjercicio, TEXTOS_POR_IDIOMA, textosLeccion } from './textos.ts'

const L01 = 'gtr.g1.l01'
const E01 = 'gtr.g1.e01'

describe('textos de las lecciones', () => {
  it.each(IDIOMAS)('en %s están todas las lecciones, con título, explicación y nombre de cada ejercicio', (idioma) => {
    for (const leccion of LECCIONES) {
      const textos = TEXTOS_POR_IDIOMA[idioma][leccion.id]
      expect(textos?.titulo.trim()).toBeTruthy()
      expect(textos?.explicacion.trim()).toBeTruthy()
      expect(Object.keys(textos?.ejercicios ?? {}).sort()).toEqual([...leccion.elementos].sort())
      expect(Object.values(textos?.ejercicios ?? {}).every((nombre) => nombre.trim().length > 0)).toBe(true)
    }
  })

  it('no hay lecciones traducidas que no estén en el paquete', () => {
    const ids = LECCIONES.map((leccion) => leccion.id).sort()
    for (const idioma of IDIOMAS) expect(Object.keys(TEXTOS_POR_IDIOMA[idioma]).sort()).toEqual(ids)
  })

  it('da el texto en el idioma pedido', () => {
    expect(textosLeccion(L01, 'ca')?.titulo).toBe('La guitarra i la postura')
    expect(textosLeccion(L01, 'en')?.titulo).toBe('The guitar and your posture')
    expect(nombreEjercicio(L01, E01, 'en')).toBe('Open E, in half notes')
  })

  it('acepta etiquetas regionales', () => {
    expect(textosLeccion(L01, 'ca-ES')?.titulo).toBe('La guitarra i la postura')
    expect(nombreEjercicio(L01, E01, 'en-GB')).toBe('Open E, in half notes')
  })

  describe('si una traducción está incompleta', () => {
    const catalan = TEXTOS_POR_IDIOMA.ca
    afterEach(() => {
      Object.assign(TEXTOS_POR_IDIOMA, { ca: catalan })
    })

    it('el ejercicio que falta sale en español', () => {
      const leccion = catalan[L01]!
      const { [E01]: _quitado, ...resto } = leccion.ejercicios
      Object.assign(TEXTOS_POR_IDIOMA, { ca: { ...catalan, [L01]: { ...leccion, ejercicios: resto } } })
      expect(nombreEjercicio(L01, E01, 'ca')).toBe('Mi al aire, en blancas')
    })

    it('la lección que falta sale en español', () => {
      const { [L01]: _quitada, ...resto } = catalan
      Object.assign(TEXTOS_POR_IDIOMA, { ca: resto })
      expect(textosLeccion(L01, 'ca')?.titulo).toBe('La guitarra y la postura')
    })
  })

  it('sin idioma, o con uno que no conoce, usa el español', () => {
    const espanol = textosLeccion(L01, 'es')
    expect(textosLeccion(L01)).toBe(espanol)
    expect(textosLeccion(L01, 'fr')).toBe(espanol)
    expect(textosLeccion(L01, 'toString')).toBe(espanol)
  })

  it('una lección o un ejercicio que no existe no rompe nada', () => {
    expect(textosLeccion('gtr.g1.l99', 'ca')).toBeUndefined()
    expect(textosLeccion('constructor')).toBeUndefined()
    expect(nombreEjercicio(L01, 'gtr.g1.e99', 'ca')).toBe('gtr.g1.e99')
    expect(nombreEjercicio(L01, 'constructor')).toBe('constructor')
    expect(nombreEjercicio('gtr.g1.l99', E01)).toBe(E01)
  })
})
