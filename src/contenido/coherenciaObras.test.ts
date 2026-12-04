import { describe, expect, it } from 'vitest'
import esteFichero from './coherenciaObras.test.ts?raw'
import { listaDeObra, PATRON_OBRAS, rutaNotasDe, textoJson } from './importarMusicXml.ts'

// `import.meta.glob` exige patrones literales: estos deben seguir la convención de `PATRON_OBRAS`.
const musicxml = import.meta.glob<string>('../../content/*/*/obras/*.musicxml', { query: '?raw', import: 'default', eager: true })
const json = import.meta.glob<string>('../../content/*/*/obras/*.notas.json', { query: '?raw', import: 'default', eager: true })

// La lista de notas de cada obra se genera siempre desde su MusicXML (M3, V4-D6): nunca se edita a mano.
// Si falla, ejecuta `npm run contenido` y sube el resultado.
describe('coherencia de las listas de notas de las obras', () => {
  const obras = Object.entries(musicxml)

  it('su glob literal sigue la convención de PATRON_OBRAS', () => {
    expect(esteFichero).toContain(`import.meta.glob<string>('../../${PATRON_OBRAS}'`)
  })

  if (obras.length === 0) {
    it('no hay MusicXML en content/: nada que comprobar', () => {
      expect(Object.keys(json)).toEqual([])
    })
  }

  it.each(obras)('%s coincide con su .notas.json', (ruta, xml) => {
    const guardado = json[rutaNotasDe(ruta)]
    expect(guardado, 'falta el .notas.json: ejecuta `npm run contenido`').toBeDefined()
    expect(guardado).toBe(textoJson(listaDeObra(ruta, xml)))
  })

  it('no sobra ningún .notas.json sin su MusicXML', () => {
    const conMusicxml = new Set(Object.keys(musicxml).map(rutaNotasDe))
    const huerfanos = Object.keys(json).filter((ruta) => !conMusicxml.has(ruta))
    expect(huerfanos).toEqual([])
  })
})
