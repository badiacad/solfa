import { describe, expect, it } from 'vitest'
import { LECCIONES, OBRAS, PRUEBA } from '../../content/gtr/g1/paquete.ts'
import { IDIOMAS } from '../i18n/idiomas.ts'
import { INSTRUMENTO_ACTUAL } from './catalogoActual.ts'
import { obraDePrueba } from './obraDePrueba.ts'
import { prepararObras } from './obras.ts'
import { TEXTOS_OBRAS_POR_IDIOMA, textosObra } from './textos.ts'

const CAMPOS_DE_TEXTO = ['titulo', 'autor'] as const
type TablaParcial = Readonly<Record<string, Readonly<Record<string, Partial<Record<(typeof CAMPOS_DE_TEXTO)[number], string>>>>>>

/** Textos `<nombre>.titulo/autor` que faltan o están vacíos, por idioma, y claves que no corresponden a ninguna obra. */
function problemasDeTextosDeObra(nombres: readonly string[], textosPorIdioma: TablaParcial): string[] {
  const problemas: string[] = []
  for (const [idioma, textos] of Object.entries(textosPorIdioma)) {
    for (const nombre of nombres) {
      for (const campo of CAMPOS_DE_TEXTO) {
        if (!textos[nombre]?.[campo]?.trim()) problemas.push(`${idioma}: falta ${nombre}.${campo}`)
      }
    }
    for (const nombre of Object.keys(textos)) {
      if (!nombres.includes(nombre)) problemas.push(`${idioma}: ${nombre} no es una obra del paquete`)
    }
  }
  return problemas
}

describe('prepararObras', () => {
  it('da el id obra.<nombre>.gtr y la lista validada', () => {
    const [obra] = prepararObras([obraDePrueba()], LECCIONES, 'gtr')
    expect(obra?.id).toBe('obra.prueba.gtr')
    expect(obra?.lista.id).toBe('obra.prueba.gtr')
    expect(obra?.lista.notas.length).toBeGreaterThan(0)
  })

  it('falla si la lección sugerida no existe', () => {
    expect(() => prepararObras([obraDePrueba({ leccionSugerida: 'gtr.g1.l99' })], LECCIONES, 'gtr')).toThrow(/gtr\.g1\.l99/)
  })

  it('falla con un nombre que no da un id válido, con una obra repetida o sin licencia', () => {
    expect(() => prepararObras([obraDePrueba({ nombre: 'Con Espacios' })], LECCIONES, 'gtr')).toThrow(/identificador/)
    expect(() => prepararObras([obraDePrueba(), obraDePrueba()], LECCIONES, 'gtr')).toThrow(/repetida/)
    expect(() => prepararObras([obraDePrueba({ licencia: ' ' })], LECCIONES, 'gtr')).toThrow(/licencia/)
  })

  it('falla con el MusicXML vacío', () => {
    expect(() => prepararObras([obraDePrueba({ musicxml: ' ' })], LECCIONES, 'gtr')).toThrow(/MusicXML está vacío/)
  })

  it('falla si la lista de notas no es válida', () => {
    const vacia = JSON.stringify({ id: 'x', tempo: [], compas: [], notas: [] })
    expect(() => prepararObras([obraDePrueba({ notasJson: vacia })], LECCIONES, 'gtr')).toThrow(/no válida/)
  })

  it('falla con un .notas.json que no es JSON, con contexto', () => {
    expect(() => prepararObras([obraDePrueba({ notasJson: '{' })], LECCIONES, 'gtr')).toThrow('obra.prueba.gtr: el .notas.json no es JSON válido')
  })

  it.each(['{}', 'null', '[]', '3'])('falla con un .notas.json de forma no válida (%s)', (notasJson) => {
    expect(() => prepararObras([obraDePrueba({ notasJson })], LECCIONES, 'gtr')).toThrow('obra.prueba.gtr: forma del .notas.json no válida')
  })

  it('la lista solo lleva id, tempo, compas y notas', () => {
    const extra = JSON.stringify({ ...JSON.parse(obraDePrueba().notasJson), sobra: true })
    const [obra] = prepararObras([obraDePrueba({ notasJson: extra })], LECCIONES, 'gtr')
    expect(Object.keys(obra?.lista ?? {}).sort()).toEqual(['compas', 'id', 'notas', 'tempo'])
  })

  it('las obras del paquete real se preparan sin error (si no, el temario saldría vacío en el móvil)', () => {
    expect(() => prepararObras(OBRAS, LECCIONES, INSTRUMENTO_ACTUAL)).not.toThrow()
  })
})

describe('textos de las obras', () => {
  const nombres = OBRAS.map((obra) => obra.nombre)

  it.each(IDIOMAS)('en %s cada obra del paquete tiene título y autor, y no sobra ninguna', (idioma) => {
    expect(problemasDeTextosDeObra(nombres, { [idioma]: TEXTOS_OBRAS_POR_IDIOMA[idioma] })).toEqual([])
  })

  it('detecta lo que falta, lo que está vacío y lo que sobra', () => {
    const textos = { es: { a: { titulo: 'A', autor: 'X' } }, ca: { a: { titulo: 'A', autor: ' ' } }, en: { z: { titulo: 'Z', autor: 'Z' } } }
    expect(problemasDeTextosDeObra(['a'], textos)).toEqual([
      'ca: falta a.autor',
      'en: falta a.titulo',
      'en: falta a.autor',
      'en: z no es una obra del paquete',
    ])
  })

  it('textosObra da el idioma pedido y, si falta, el español', () => {
    const tabla = {
      es: { a: { titulo: 'A es', autor: 'X' } },
      ca: { a: { titulo: 'A ca', autor: 'X' } },
      en: { b: { titulo: 'B en', autor: 'Y' } },
    }
    expect(textosObra('a', 'ca-ES', tabla)?.titulo).toBe('A ca')
    expect(textosObra('a', 'en', tabla)?.titulo).toBe('A es')
    expect(textosObra('a', 'fr', tabla)?.titulo).toBe('A es')
    expect(textosObra('b', 'en', tabla)?.titulo).toBe('B en')
    expect(textosObra('no-existe', 'es', tabla)).toBeUndefined()
    expect(textosObra('constructor', 'es', tabla)).toBeUndefined()
  })

  it('las obras del paquete no son ejercicios de ninguna lección ni de la prueba de nivel', () => {
    const ids = new Set(OBRAS.map((obra) => `obra.${obra.nombre}.gtr`))
    const ejercicios = [...LECCIONES.flatMap((leccion) => leccion.elementos), ...PRUEBA.elementos]
    expect(ejercicios.some((id) => ids.has(id))).toBe(false)
  })
})
