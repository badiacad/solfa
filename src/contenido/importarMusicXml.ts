import { importer, Settings } from '@coderline/alphatab'
import { esInstrumento, type Instrumento, type ListaNotas } from '../data/esquema.ts'
import { tipoDeId } from './ids.ts'
import { listaDesdePartitura } from './listaDesdePartitura.ts'

/** Dónde viven las obras (glob relativo a la raíz del repositorio): `content/<instrumento>/<grado>/obras/<nombre>.musicxml`. */
export const PATRON_OBRAS = 'content/*/*/obras/*.musicxml'

/** La misma convención como expresión regular, con o sin prefijo de carpeta (`../../content/…` en los tests de Vite). */
const RUTA_OBRA = /(?:^|\/)content\/([^/]+)\/g[1-8]\/obras\/([^/]+)\.musicxml$/

/** Ruta del `.notas.json` que va junto a un `.musicxml`. */
export function rutaNotasDe(rutaMusicxml: string): string {
  return rutaMusicxml.replace(/\.musicxml$/, '.notas.json')
}

/**
 * Importa alphaTab: solo lo usan el script `npm run contenido` y los tests, nunca la app al arrancar.
 * Lista de notas de una obra a partir de su MusicXML; la ruta (con `/`) da el instrumento y el nombre de la obra.
 */
export function listaDeObra(ruta: string, xml: string): ListaNotas {
  const partes = RUTA_OBRA.exec(ruta)
  const instrumento = partes?.[1]
  const nombre = partes?.[2]
  if (!instrumento || !nombre) throw new Error(`${ruta}: no es content/<instrumento>/g1–g8/obras/<nombre>.musicxml`)
  if (!esInstrumento(instrumento)) throw new Error(`${ruta}: ${instrumento} no es un instrumento conocido`)
  const id = `obra.${nombre}.${instrumento}`
  if (tipoDeId(id) !== 'obra') throw new Error(`${ruta}: ${id} no es un identificador de obra válido`)
  return listaDesdeMusicXml(xml, instrumento, id)
}

/** Lo que alphaTab ignora o deduce en silencio y esta conversión no admite (V4-D10), por compás. */
const NO_ADMITIDO: readonly (readonly [RegExp, string])[] = [
  [/<measure-repeat\b/, 'tiene repetición de compás, que no se admite (escribe la música completa)'],
  [
    /<sound\b[^>]*\b(?:dacapo|dalsegno|segno|coda|fine|tocoda)\s*=/,
    'tiene saltos (da capo, dal segno, coda, fine…), que no se admiten (escribe la música completa)',
  ],
  [/<cue\b/, 'tiene notas de cue, que no se admiten'],
  [/<ornaments\b/, 'tiene ornamentos, que no se admiten'],
  [/<unpitched\b/, 'tiene notas sin altura (percusión), que no se admiten'],
]

/** Texto del XML sin comentarios ni bloques CDATA (no deben contar como notas ni elementos). */
function sinComentarios(xml: string): string {
  return xml.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
}

/** Valor de un elemento de texto simple dentro de un fragmento de XML. */
function valorDe(fragmento: string, etiqueta: string): string | undefined {
  return new RegExp(`<${etiqueta}>\\s*([^<]*?)\\s*</${etiqueta}>`).exec(fragmento)?.[1]
}

/** Nombre legible de la nota del XML, para los errores. */
function nombreDeNota(nota: string): string {
  const alteracion = valorDe(nota, 'alter')
  return `${valorDe(nota, 'step') ?? '?'}${alteracion === undefined ? '' : ` (alter ${alteracion})`}${valorDe(nota, 'octave') ?? '?'}`
}

/** ¿Trae `<string>` y `<fret>` dentro del mismo `<technical>`? */
function tieneDigitacion(nota: string): boolean {
  return [...nota.matchAll(/<technical\b[^>]*>([\s\S]*?)<\/technical>/g)].some(
    ([, tecnica = '']) => /^\d+$/.test(valorDe(tecnica, 'string') ?? '') && /^\d+$/.test(valorDe(tecnica, 'fret') ?? ''),
  )
}

/** Identifica la nota para emparejar sus ligaduras: pentagrama, voz y altura. */
function claveDeLigadura(nota: string): string {
  return ['staff', 'voice', 'step', 'alter', 'octave'].map((etiqueta) => valorDe(nota, etiqueta) ?? '').join('|')
}

/** Notas (su contenido) de un compás. */
function notasDelCompas(compas: string): string[] {
  return [...compas.matchAll(/<note\b[^>]*>([\s\S]*?)<\/note>/g)].map(([, nota = '']) => nota)
}

/** Ligaduras abiertas (origen sin destino) o cerradas sin origen: alphaTab las descarta en silencio. */
function comprobarLigaduras(compases: readonly string[]): void {
  const abiertas = new Map<string, number>()
  compases.forEach((compas, i) => {
    for (const nota of notasDelCompas(compas)) {
      const clave = claveDeLigadura(nota)
      const tipos = [...nota.matchAll(/<tie\b[^>]*\btype\s*=\s*["'](start|stop)["']/g)].map(([, tipo]) => tipo)
      if (tipos.includes('stop') && !abiertas.delete(clave)) {
        throw new Error(`compás ${i + 1}, nota ${nombreDeNota(nota)}: ligadura sin nota de origen`)
      }
      if (tipos.includes('start')) abiertas.set(clave, i + 1)
    }
  })
  const [compas] = abiertas.values()
  if (compas !== undefined) throw new Error(`compás ${compas}: ligadura sin nota de destino`)
}

/**
 * Comprueba sobre el texto del MusicXML (sin parsearlo entero) la primera `<part>` (tu pista), porque alphaTab deduce
 * o descarta en silencio lo siguiente: cada nota con altura debe traer `<string>` y `<fret>` en el mismo `<technical>`
 * (si no, deduce el traste); no se admiten `<cue>`, `<ornaments>`, `<unpitched>`, repetición de compás ni saltos en
 * `<sound>`; y las ligaduras deben cerrarse. Los compases se numeran por su posición (índice + 1), igual que la lista.
 */
export function comprobarMusicXml(xml: string): void {
  const limpio = sinComentarios(xml)
  if (/<score-timewise\b/.test(limpio)) throw new Error('el MusicXML es score-timewise, que no se admite (usa score-partwise)')
  const pista = /<part(?:\s[^>]*)?>([\s\S]*?)<\/part>/.exec(limpio)?.[1]
  if (pista === undefined) throw new Error('el MusicXML no tiene ninguna <part>')
  const compases = [...pista.matchAll(/<measure(?:\s[^>]*)?>([\s\S]*?)<\/measure>/g)].map(([, contenido = '']) => contenido)
  compases.forEach((compas, i) => {
    const donde = `compás ${i + 1}`
    for (const [patron, mensaje] of NO_ADMITIDO) if (patron.test(compas)) throw new Error(`${donde}: ${mensaje}`)
    for (const nota of notasDelCompas(compas)) {
      if (/<rest\b/.test(nota) || tieneDigitacion(nota)) continue
      throw new Error(`${donde}, nota ${nombreDeNota(nota)}: falta la cuerda o el traste en el MusicXML (no se adivina la digitación)`)
    }
  })
  comprobarLigaduras(compases)
}

export function listaDesdeMusicXml(xml: string, instrumento: Instrumento, id: string): ListaNotas {
  comprobarMusicXml(xml)
  const partitura = importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(xml), new Settings())
  return listaDesdePartitura(partitura, instrumento, id)
}

/** El JSON tal como se guarda junto al MusicXML: formateado y con salto de línea final. */
export function textoJson(lista: ListaNotas): string {
  return `${JSON.stringify(lista, null, 2)}\n`
}
