import { importer, Settings } from '@coderline/alphatab'
import { describe, expect, it } from 'vitest'
import { listaDesdeMusicXml } from './importarMusicXml.ts'
import { TICKS_POR_NEGRA } from './listaDesdePartitura.ts'
import partituraPrueba from './partitura-prueba.musicxml?raw'

const ID = 'obra.prueba.gtr'
const leer = (xml: string) => listaDesdeMusicXml(xml, 'gtr', ID)
/** Cambia un fragmento único del MusicXML de prueba (falla si no está, para que el test no pase en falso). */
const cambiar = (de: string, a: string) => {
  expect(partituraPrueba.split(de)).toHaveLength(2)
  return partituraPrueba.replace(de, a)
}

/** El mi agudo al aire de la tablatura (pentagrama 2) del primer compás de la partitura de prueba. */
const TAB_MI = '<staff>2</staff><notations><technical><string>1</string><fret>0</fret>'

// --- Partituras mínimas de una pista y un pentagrama, para los casos que la de prueba no cubre ---

interface OpcionesNota {
  ligadura?: 'inicio' | 'fin' | 'ambas'
  puntillo?: boolean
  tresillo?: boolean
  adorno?: boolean
  voz?: number
}

/** Nota con cuerda y traste. `duracion` va en divisiones; `tipo` es la figura (quarter, eighth…). */
function nota(paso: string, octava: number, duracion: number, tipo: string, cuerda: number, traste: number, opciones: OpcionesNota = {}) {
  const { ligadura, puntillo, tresillo, adorno, voz = 1 } = opciones
  const liga = ligadura === 'fin' || ligadura === 'ambas' ? '<tie type="stop"/>' : ''
  const ligaInicio = ligadura === 'inicio' || ligadura === 'ambas' ? '<tie type="start"/>' : ''
  const marcas = `${liga ? '<tied type="stop"/>' : ''}${ligaInicio ? '<tied type="start"/>' : ''}`
  return (
    `<note>${adorno ? '<grace/>' : ''}<pitch><step>${paso}</step><octave>${octava}</octave></pitch>` +
    `${adorno ? '' : `<duration>${duracion}</duration>`}${liga}${ligaInicio}<voice>${voz}</voice><type>${tipo}</type>` +
    `${puntillo ? '<dot/>' : ''}${tresillo ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : ''}` +
    `<notations>${marcas}<technical><string>${cuerda}</string><fret>${traste}</fret></technical></notations></note>`
  )
}
const mi4 = (duracion: number, tipo: string, opciones?: OpcionesNota) => nota('E', 4, duracion, tipo, 1, 0, opciones)
const sol4 = (duracion: number, tipo: string, opciones?: OpcionesNota) => nota('G', 4, duracion, tipo, 1, 3, opciones)

const atributos = (divisiones: number, pulsos = 4) =>
  `<attributes><divisions>${divisiones}</divisions><key><fifths>0</fifths></key><time><beats>${pulsos}</beats><beat-type>4</beat-type></time>` +
  '<clef><sign>TAB</sign><line>5</line></clef><staff-details><staff-lines>6</staff-lines>' +
  [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([paso, octava], i) => `<staff-tuning line="${i + 1}"><tuning-step>${paso}</tuning-step><tuning-octave>${octava}</tuning-octave></staff-tuning>`).join('') +
  '</staff-details></attributes>'
const tempo = (ppm: number) =>
  `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${ppm}</per-minute></metronome></direction-type><sound tempo="${ppm}"/></direction>`
const medida = (numero: number, contenido: string, atributosDeMedida = '') => `<measure number="${numero}"${atributosDeMedida}>${contenido}</measure>`
const partituraDe = (...medidas: string[]) =>
  '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitarra</part-name></score-part></part-list>' +
  `<part id="P1">${medidas.join('')}</part></score-partwise>`

describe('listaDesdePartitura', () => {
  const lista = leer(partituraPrueba)

  it('lee tonos, cuerdas, trastes, compases y pulsos de la primera pista, sin silencios', () => {
    expect(lista.id).toBe(ID)
    expect(lista.notas).toEqual([
      { i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 },
      { i: 1, midi: 67, inicio: 2, duracion: 3, compas: 1, cuerda: 1, traste: 3 },
      { i: 2, midi: 59, inicio: 5, duracion: 1, compas: 2, cuerda: 2, traste: 0 },
      { i: 3, midi: 62, inicio: 6, duracion: 1, compas: 2, cuerda: 2, traste: 3 },
    ])
  })

  it('suma la ligadura a una sola nota (el sol de 2 pulsos + 1)', () => {
    expect(lista.notas.filter((nota) => nota.midi === 67)).toHaveLength(1)
  })

  it('recoge el compás de 3/4 y el cambio de tempo desde el pulso 0', () => {
    expect(lista.compas).toEqual([
      { pulso: 0, numerador: 4, denominador: 4 },
      { pulso: 4, numerador: 3, denominador: 4 },
    ])
    expect(lista.tempo).toEqual([
      { pulso: 0, ppm: 100 },
      { pulso: 4, ppm: 80 },
    ])
  })

  it('usa solo la primera pista: las notas y cuerdas de la segunda no aparecen', () => {
    // La segunda pista tiene un do grave (48) y un sol grave (43) en la cuerda 5, que no están en la primera.
    const conCuerdas = cambiar(
      '<type>whole</type></note>',
      '<type>whole</type><notations><technical><string>5</string><fret>3</fret></technical></notations></note>',
    )
    const resultado = leer(conCuerdas)
    expect(resultado).toEqual(lista)
    expect(resultado.notas.map((nota) => nota.midi)).not.toContain(48)
    expect(new Set(resultado.notas.map((nota) => nota.cuerda))).toEqual(new Set([1, 2]))
  })

  it('lanza un error con el compás y la nota si falta la cuerda y el traste', () => {
    const sinDigitar = cambiar(TAB_MI, '<staff>2</staff><notations><technical>')
    expect(() => leer(sinDigitar)).toThrow(/compás 1, nota E4: falta la cuerda o el traste/)
  })

  it('lanza un error si falta la cuerda y solo queda el traste', () => {
    const sinCuerda = cambiar(TAB_MI, '<staff>2</staff><notations><technical><fret>0</fret>')
    expect(() => leer(sinCuerda)).toThrow(/compás 1, nota E4: falta la cuerda o el traste/)
  })

  it('lanza un error si solo falta el traste (alphaTab lo deduciría del tono)', () => {
    const sinTraste = cambiar(TAB_MI, '<staff>2</staff><notations><technical><string>1</string>')
    expect(() => leer(sinTraste)).toThrow(/compás 1, nota E4: falta la cuerda o el traste/)
  })

  it('no exige cuerda y traste a las notas de la segunda pista ni a los silencios', () => {
    expect(() => leer(partituraPrueba)).not.toThrow()
  })

  it('lanza un error si el midi no cuadra con la cuerda y el traste', () => {
    const traste = cambiar(TAB_MI, '<staff>2</staff><notations><technical><string>1</string><fret>1</fret>')
    expect(() => leer(traste)).toThrow(/compás 1, nota 64: el midi 64 no cuadra con la cuerda 1 y el traste 1/)
  })

  it('lanza un error si el instrumento no es de cuerda', () => {
    expect(() => listaDesdeMusicXml(partituraPrueba, 'pno', ID)).toThrow(/no es un instrumento de cuerda/)
  })
})

describe('listaDesdePartitura: figuras, ligaduras, tempo y anacrusa', () => {
  it('lee un tresillo de corcheas (1/3 de pulso cada una) sin errores de redondeo', () => {
    const xml = partituraDe(
      medida(1, `${atributos(3)}${[0, 1, 2].map(() => mi4(1, 'eighth', { tresillo: true })).join('')}${[0, 1, 2].map(() => sol4(3, 'quarter')).join('')}`),
    )
    const [a, b, c] = leer(xml).notas
    expect([a?.inicio, b?.inicio, c?.inicio]).toEqual([0, 1 / 3, 2 / 3])
    expect([a?.duracion, b?.duracion, c?.duracion]).toEqual([1 / 3, 1 / 3, 1 / 3])
  })

  it('lee un puntillo: negra con puntillo (1,5 pulsos) + corchea (0,5)', () => {
    const xml = partituraDe(medida(1, `${atributos(2)}${mi4(3, 'quarter', { puntillo: true })}${mi4(1, 'eighth')}${sol4(4, 'half')}`))
    expect(leer(xml).notas.map(({ inicio, duracion }) => [inicio, duracion])).toEqual([
      [0, 1.5],
      [1.5, 0.5],
      [2, 2],
    ])
  })

  it('suma una ligadura encadenada (blanca + blanca + redonda) en una sola nota', () => {
    const xml = partituraDe(
      medida(1, `${atributos(1)}${mi4(2, 'half', { ligadura: 'inicio' })}${mi4(2, 'half', { ligadura: 'ambas' })}`),
      medida(2, mi4(4, 'whole', { ligadura: 'fin' })),
    )
    expect(leer(xml).notas).toEqual([{ i: 0, midi: 64, inicio: 0, duracion: 8, compas: 1, cuerda: 1, traste: 0 }])
  })

  it('lanza un error si una ligadura une notas con distinta cuerda o traste', () => {
    // El sol4 de la cuerda 1 (traste 3) y el sol4 de la cuerda 2 (traste 8) suenan igual, pero no es la misma digitación.
    const xml = partituraDe(
      medida(1, `${atributos(1)}${sol4(4, 'whole', { ligadura: 'inicio' })}`),
      medida(2, nota('G', 4, 4, 'whole', 2, 8, { ligadura: 'fin' })),
    )
    expect(() => leer(xml)).toThrow(/compás 2, nota 67: la ligadura une notas con distinta cuerda o traste/)
  })

  it('recoge un cambio de tempo a mitad de compás y no repite un tempo igual al anterior', () => {
    const xml = partituraDe(
      medida(1, `${atributos(1)}${tempo(100)}${mi4(1, 'quarter')}${mi4(1, 'quarter')}${tempo(120)}${mi4(1, 'quarter')}${mi4(1, 'quarter')}`),
      medida(2, `${tempo(120)}${mi4(4, 'whole')}`),
    )
    expect(leer(xml).tempo).toEqual([
      { pulso: 0, ppm: 100 },
      { pulso: 2, ppm: 120 },
    ])
  })

  it('acepta una anacrusa marcada con implicit="yes"', () => {
    const xml = partituraDe(medida(0, `${atributos(1)}${mi4(1, 'quarter')}`, ' implicit="yes"'), medida(1, mi4(4, 'whole')))
    const resultado = leer(xml)
    expect(resultado.notas.map(({ inicio, duracion, compas }) => [inicio, duracion, compas])).toEqual([
      [0, 1, 1],
      [1, 4, 2],
    ])
    expect(resultado.compas).toEqual([{ pulso: 0, numerador: 4, denominador: 4 }])
  })

  it('lanza un error con el compás si una anacrusa no está marcada con implicit="yes"', () => {
    const xml = partituraDe(medida(1, `${atributos(1)}${mi4(1, 'quarter')}`), medida(2, mi4(4, 'whole')))
    expect(() => leer(xml)).toThrow(/compás 1: sus notas suman 1 pulsos y el compás dura 4; si es una anacrusa, márcala con implicit="yes"/)
  })
})

describe('listaDesdePartitura: lo que no se admite (V4-D10)', () => {
  const completo = (extra = '') => `${atributos(1)}${extra}${mi4(4, 'whole')}`

  it.each([
    ['inicio de repetición', medida(1, `<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>${completo()}`)],
    ['fin de repetición', medida(1, `${completo()}<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>`)],
    [
      'finales alternativos',
      medida(1, `<barline location="left"><ending number="1" type="start"/></barline>${completo()}<barline location="right"><ending number="1" type="stop"/></barline>`),
    ],
  ])('lanza un error con el compás si hay %s', (_nombre, compas) => {
    expect(() => leer(partituraDe(compas))).toThrow(/compás 1: tiene repeticiones o finales alternativos/)
  })

  it('lanza un error con el compás si hay una nota de adorno', () => {
    const xml = partituraDe(medida(1, `${atributos(1)}${sol4(0, 'eighth', { adorno: true })}${mi4(4, 'whole')}`))
    expect(() => leer(xml)).toThrow(/compás 1: tiene notas de adorno/)
  })

  it('lanza un error con el compás si hay más de una voz con notas en tu pista', () => {
    const xml = partituraDe(medida(1, `${completo()}<backup><duration>4</duration></backup>${sol4(4, 'whole', { voz: 2 })}`))
    expect(() => leer(xml)).toThrow(/compás 1: tiene más de una voz con notas/)
  })
})

describe('TICKS_POR_NEGRA', () => {
  it('coincide con la duración de una negra y la posición del segundo compás que calcula alphaTab', () => {
    const partitura = importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(partituraPrueba), new Settings())
    const negra = partitura.tracks[0]?.staves[0]?.bars[0]?.voices[0]?.beats[0]
    expect(negra?.playbackDuration).toBe(TICKS_POR_NEGRA)
    expect(partitura.masterBars[1]?.start).toBe(4 * TICKS_POR_NEGRA)
  })
})

describe('listaDesdePartitura: saltos y marcas que no se admiten (V4-D10)', () => {
  const completo = (extra = '') => `${atributos(1)}${extra}${mi4(4, 'whole')}`
  const direccion = (contenido: string) => `<direction placement="above"><direction-type>${contenido}</direction-type></direction>`

  it.each([
    ['da capo', `${direccion('<words>D.C.</words>')}<sound dacapo="yes"/>`],
    ['dal segno', '<sound dalsegno="s1"/>'],
    ['fine', '<sound fine="yes"/>'],
    ['tocoda', '<sound tocoda="c1"/>'],
    ['segno en sound', '<sound segno="s1"/>'],
  ])('lanza un error con el compás si hay %s en <sound>', (_nombre, extra) => {
    expect(() => leer(partituraDe(medida(1, completo(extra))))).toThrow(/compás 1: tiene saltos/)
  })

  it.each([
    ['segno', direccion('<segno/>')],
    ['coda', direccion('<coda/>')],
  ])('lanza un error con el compás si hay %s como marca (lo detecta el modelo de alphaTab)', (_nombre, extra) => {
    expect(() => leer(partituraDe(medida(1, completo(extra))))).toThrow(/compás 1: tiene saltos/)
  })

  it('lanza un error con el compás si hay repetición de compás', () => {
    const estilo = '<measure-style><measure-repeat type="start">1</measure-repeat></measure-style>'
    const xml = partituraDe(medida(1, completo()), medida(2, `<attributes>${estilo}</attributes>${mi4(4, 'whole')}`))
    expect(() => leer(xml)).toThrow(/compás 2: tiene repetición de compás/)
  })

  it.each([
    ['cue', '<note><cue/><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>', /compás 1: tiene notas de cue/],
    [
      'ornamentos',
      '<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type><notations><ornaments><trill-mark/></ornaments><technical><string>1</string><fret>0</fret></technical></notations></note>',
      /compás 1: tiene ornamentos/,
    ],
    ['notas sin altura', '<note><unpitched><display-step>E</display-step><display-octave>4</display-octave></unpitched><duration>4</duration><voice>1</voice><type>whole</type></note>', /compás 1: tiene notas sin altura/],
  ])('lanza un error con el compás si hay %s', (_nombre, notaRara, error) => {
    expect(() => leer(partituraDe(medida(1, `${atributos(1)}${notaRara}`)))).toThrow(error)
  })

  it('un bloque CDATA no cuenta: lo de dentro se ignora igual que un comentario', () => {
    const xml = partituraDe(medida(1, completo('<![CDATA[<unpitched/><cue/>]]>')))
    expect(() => leer(xml)).not.toThrow()
  })

  it('lanza un error si la cuerda y el traste no están dentro del mismo <technical>', () => {
    const separados =
      '<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type>' +
      '<notations><technical><string>1</string></technical><technical><fret>0</fret></technical></notations></note>'
    expect(() => leer(partituraDe(medida(1, `${atributos(1)}${separados}`)))).toThrow(/compás 1, nota E4: falta la cuerda o el traste/)
  })

  it('lanza un error claro si no hay <part> o el documento es score-timewise', () => {
    expect(() => leer('<?xml version="1.0"?><score-partwise version="4.0"><part-list/></score-partwise>')).toThrow(/no tiene ninguna <part>/)
    expect(() => leer('<?xml version="1.0"?><score-timewise version="4.0"><measure number="1"/></score-timewise>')).toThrow(/score-timewise/)
  })

  it('numera los compases por posición, no por el atributo number (con comillas simples o sin él)', () => {
    const sinDigitar = '<note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>'
    const xml = partituraDe(medida(1, completo()), `<measure number='x'>${sinDigitar}</measure>`)
    expect(() => leer(xml)).toThrow(/compás 2, nota E4: falta la cuerda o el traste/)
    expect(() => leer(partituraDe(`<measure>${atributos(1)}${sinDigitar}</measure>`))).toThrow(/compás 1, nota E4/)
  })

  it('lanza un error si otro pentagrama de la primera pista toca notas distintas', () => {
    // El pentagrama 1 (notación) pasa a tocar un fa en vez del mi de la tablatura.
    const distinto = cambiar(
      '<step>E</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><staff>1</staff><notations><technical><string>1</string><fret>0</fret>',
      '<step>F</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><staff>1</staff><notations><technical><string>1</string><fret>1</fret>',
    )
    expect(() => leer(distinto)).toThrow(/compás 1: otro pentagrama de tu pista tiene notas distintas/)
  })

  it('lanza un error con el compás si un compás de solo silencios no dura lo que el compás', () => {
    const silencio = '<note><rest/><duration>3</duration><voice>1</voice><type>half</type><dot/></note>'
    const xml = partituraDe(medida(1, completo()), medida(2, silencio))
    expect(() => leer(xml)).toThrow(/compás 2: sus silencios suman 3 pulsos y el compás dura 4/)
  })

  it('acepta un compás de solo silencios completo', () => {
    const silencio = '<note><rest measure="yes"/><duration>4</duration><voice>1</voice></note>'
    expect(() => leer(partituraDe(medida(1, completo()), medida(2, silencio)))).not.toThrow()
  })

  it('lanza un error con el compás si una ligadura se abre y no se cierra (al final o a mitad de obra)', () => {
    const abierta = partituraDe(medida(1, `${atributos(1)}${mi4(4, 'whole', { ligadura: 'inicio' })}`))
    expect(() => leer(abierta)).toThrow(/compás 1: ligadura sin nota de destino/)
    const mitad = partituraDe(medida(1, `${atributos(1)}${mi4(4, 'whole', { ligadura: 'inicio' })}`), medida(2, sol4(4, 'whole')))
    expect(() => leer(mitad)).toThrow(/compás 1: ligadura sin nota de destino/)
  })

  it('lanza un error con el compás si una ligadura se cierra sin haberse abierto', () => {
    const suelta = partituraDe(medida(1, `${atributos(1)}${mi4(4, 'whole', { ligadura: 'fin' })}`))
    expect(() => leer(suelta)).toThrow(/compás 1, nota E4: ligadura sin nota de origen/)
  })

  it('ignora un comentario <!-- --> con una nota sin digitación', () => {
    const comentario = '<!-- <note><pitch><step>C</step><octave>3</octave></pitch><duration>1</duration></note> -->'
    expect(leer(partituraDe(medida(1, completo(comentario))))).toEqual(leer(partituraDe(medida(1, completo()))))
  })

  it('lanza un error si una nota de acorde (<chord/>) no tiene digitación', () => {
    const acorde = '<note><chord/><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>'
    expect(() => leer(partituraDe(medida(1, `${completo()}${acorde}`)))).toThrow(/compás 1, nota G4: falta la cuerda o el traste/)
  })
})
