import type { model } from '@coderline/alphatab'
import type { CambioCompas, CambioTempo, Instrumento, ListaNotas, NotaEsperada } from '../data/esquema.ts'
import { afinacionDe } from './afinacion.ts'
import { revisarListaNotas } from './listaNotas.ts'

/**
 * Ticks por negra del modelo de alphaTab (`MidiUtils.QuarterTime`, que la librería no exporta). Se repite aquí
 * para que este módulo solo importe tipos de alphaTab: la librería la cargan el script y los tests, nunca la app
 * al arrancar. Un test la compara con la duración real de una negra cargada por alphaTab.
 */
export const TICKS_POR_NEGRA = 960
const SEMITONOS_POR_OCTAVA = 12
/** `GraceType.None` de alphaTab (no se importa el enum para no cargar la librería). */
const SIN_ADORNO = 0

/** Afinación del instrumento; el error lleva el id de la obra. */
function afinacionDeObra(instrumento: Instrumento, id: string): readonly number[] {
  try {
    return afinacionDe(instrumento)
  } catch (error) {
    throw new Error(`${id}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Pentagrama con las cuerdas y trastes (la tablatura); si la pista no tiene tablatura, el primero. */
function pentagramaDeTusNotas(partitura: model.Score): model.Staff {
  const pista = partitura.tracks[0]
  const pentagrama = pista?.staves.find((candidato) => candidato.showTablature) ?? pista?.staves[0]
  if (!pentagrama) throw new Error('La partitura no tiene ninguna pista')
  return pentagrama
}

/** MIDI sonoro de la nota (alphaTab lo guarda como octava + tono, con la octava MIDI + 1, y ya aplica `<transpose>`). */
function midiDeLaPartitura(nota: model.Note): number {
  return nota.octave * SEMITONOS_POR_OCTAVA + nota.tone
}

/** Cuerda y traste de la nota; alphaTab numera las cuerdas desde la más grave y la lista, desde la más aguda. */
function digitacion(nota: model.Note, afinacion: readonly number[], donde: string): Pick<NotaEsperada, 'midi' | 'cuerda' | 'traste'> {
  if (!Number.isInteger(nota.string) || !Number.isInteger(nota.fret)) {
    throw new Error(`${donde}: falta la cuerda o el traste (no se adivina la digitación)`)
  }
  const cuerda = afinacion.length - nota.string + 1
  const alAire = afinacion[cuerda - 1]
  if (alAire === undefined) throw new Error(`${donde}: la cuerda ${cuerda} no existe`)
  const midi = midiDeLaPartitura(nota)
  if (alAire + nota.fret !== midi) {
    throw new Error(`${donde}: el midi ${midi} no cuadra con la cuerda ${cuerda} y el traste ${nota.fret} (afinación estándar: ${alAire + nota.fret})`)
  }
  return { midi, cuerda, traste: nota.fret }
}

function mapaDeTempo(partitura: model.Score): CambioTempo[] {
  const cambios = partitura.masterBars.flatMap((compas) =>
    compas.tempoAutomations.map((automatizacion) => ({
      // La posición es relativa a la duración completa del compás, también en una anacrusa (como alphaTab).
      pulso: (compas.start + automatizacion.ratioPosition * compas.calculateDuration(false)) / TICKS_POR_NEGRA,
      ppm: automatizacion.value,
    })),
  )
  const todos = cambios[0]?.pulso === 0 ? cambios : [{ pulso: 0, ppm: partitura.tempo }, ...cambios]
  // Un cambio al mismo tempo que el anterior no es un cambio (igual que en el mapa de compás).
  return todos.filter((cambio, i) => cambio.ppm !== todos[i - 1]?.ppm)
}

function mapaDeCompas(partitura: model.Score): CambioCompas[] {
  const cambios: CambioCompas[] = []
  for (const compas of partitura.masterBars) {
    const { timeSignatureNumerator: numerador, timeSignatureDenominator: denominador } = compas
    const anterior = cambios.at(-1)
    if (anterior?.numerador === numerador && anterior?.denominador === denominador) continue
    cambios.push({ pulso: compas.start / TICKS_POR_NEGRA, numerador, denominador })
  }
  return cambios
}

/** Duración en ticks de los pulsos de una voz. */
function ticksDeLaVoz(voz: model.Voice): number {
  return voz.beats.reduce((suma, pulso) => suma + pulso.playbackDuration, 0)
}

/** Midis (ordenados) de las notas con altura de un compás, de todas sus voces. */
function midisDelCompas(compas: model.Bar): number[] {
  return compas.voices
    .flatMap((voz) => voz.beats.flatMap((pulso) => (pulso.isRest ? [] : pulso.notes.map(midiDeLaPartitura))))
    .sort((a, b) => a - b)
}

/**
 * Los saltos de la partitura (da capo, dal segno, coda, fine…) no se admiten. `masterBar.directions` solo contiene
 * valores del enum `Direction` de alphaTab (TargetFine, TargetSegno, TargetCoda, Jump…: ids 0–18) y todos son saltos
 * o destinos de salto, así que basta con que no esté vacío (sin importar el enum, que cargaría la librería).
 */
function tieneSaltos(compas: model.MasterBar): boolean {
  return (compas.directions?.size ?? 0) > 0
}

/** Los demás pentagramas de tu pista (p. ej. la notación junto a la tablatura) deben tocar lo mismo que el elegido. */
function revisarOtrosPentagramas(pista: model.Track, pentagrama: model.Staff): void {
  for (const otro of pista.staves) {
    if (otro === pentagrama) continue
    for (const compas of otro.bars) {
      const suyas = midisDelCompas(compas)
      const elegidas = pentagrama.bars[compas.index] ? midisDelCompas(pentagrama.bars[compas.index]!) : []
      if (suyas.length > 0 && suyas.join() !== elegidas.join()) {
        throw new Error(`compás ${compas.index + 1}: otro pentagrama de tu pista tiene notas distintas a las del pentagrama elegido, que no se admite`)
      }
    }
  }
}

/** Solo se aceptan arreglos sin repeticiones, saltos, adornos ni varias voces en tu pista, y con la anacrusa marcada (V4-D10). */
function revisarSimplicidad(pista: model.Track, pentagrama: model.Staff): void {
  revisarOtrosPentagramas(pista, pentagrama)
  for (const compas of pentagrama.bars) {
    const donde = `compás ${compas.index + 1}`
    const { masterBar } = compas
    if (masterBar.isRepeatStart || masterBar.isRepeatEnd || masterBar.repeatCount > 0 || masterBar.alternateEndings !== 0) {
      throw new Error(`${donde}: tiene repeticiones o finales alternativos, que no se admiten (escribe la música completa)`)
    }
    if (tieneSaltos(masterBar)) throw new Error(`${donde}: tiene saltos (da capo, dal segno, coda, fine…), que no se admiten (escribe la música completa)`)
    const conNotas = compas.voices.filter((voz) => voz.beats.some((pulso) => !pulso.isRest))
    if (conNotas.some((voz) => voz.beats.some((pulso) => pulso.graceType !== SIN_ADORNO))) {
      throw new Error(`${donde}: tiene notas de adorno, que no se admiten`)
    }
    if (conNotas.length > 1) throw new Error(`${donde}: tiene más de una voz con notas en tu pista, que no se admite`)
    // Un compás solo con silencios también debe durar lo que dura el compás.
    const voz = conNotas[0] ?? compas.voices.find((candidata) => candidata.beats.length > 0)
    if (!voz || masterBar.isAnacrusis) continue
    const ticks = ticksDeLaVoz(voz)
    const esperados = masterBar.calculateDuration(false)
    if (ticks !== esperados) {
      throw new Error(
        `${donde}: ${conNotas[0] ? 'sus notas suman' : 'sus silencios suman'} ${ticks / TICKS_POR_NEGRA} pulsos y el compás dura ${esperados / TICKS_POR_NEGRA}; ` +
          'si es una anacrusa, márcala con implicit="yes"',
      )
    }
  }
}

/** Nota de la lista con su duración en ticks enteros (se divide una sola vez al final, sin errores de coma flotante). */
interface Entrada {
  esperada: NotaEsperada
  ticks: number
}

function notasDeLaPista(pentagrama: model.Staff, afinacion: readonly number[]): NotaEsperada[] {
  const entradas: Entrada[] = []
  /** Nota de alphaTab → la entrada que ocupa (una ligadura prolonga la de origen). */
  const porNota = new Map<model.Note, Entrada>()

  for (const compas of pentagrama.bars) {
    for (const voz of compas.voices) {
      for (const pulso of voz.beats) {
        if (pulso.isRest) continue
        for (const nota of pulso.notes) {
          const donde = `compás ${compas.index + 1}, nota ${midiDeLaPartitura(nota)}`
          const origen = nota.tieOrigin
          if (nota.isTieDestination) {
            const entrada = origen ? porNota.get(origen) : undefined
            if (!origen || !entrada) throw new Error(`${donde}: ligadura sin nota de origen`)
            if (origen.string !== nota.string || origen.fret !== nota.fret) {
              throw new Error(`${donde}: la ligadura une notas con distinta cuerda o traste`)
            }
            entrada.ticks += pulso.playbackDuration
            porNota.set(nota, entrada)
            continue
          }
          const esperada: NotaEsperada = {
            i: 0,
            inicio: pulso.absolutePlaybackStart / TICKS_POR_NEGRA,
            duracion: 0,
            compas: compas.index + 1,
            ...digitacion(nota, afinacion, donde),
          }
          const entrada = { esperada, ticks: pulso.playbackDuration }
          entradas.push(entrada)
          porNota.set(nota, entrada)
        }
      }
    }
  }
  // Se ordena por inicio (estable) y se numeran las notas.
  return entradas
    .map(({ esperada, ticks }) => ({ ...esperada, duracion: ticks / TICKS_POR_NEGRA }))
    .sort((a, b) => a.inicio - b.inicio)
    .map((nota, i) => ({ ...nota, i }))
}

/**
 * Genera la lista de notas esperadas (M3) de la primera pista de una partitura ya leída por alphaTab (la tuya, V4-D7).
 * Los silencios no generan notas y las ligaduras suman duración a una sola nota. Unidad: pulsos de negra.
 * Lanza un error con el compás si:
 * - a una nota le falta la cuerda o el traste, o su midi no cuadra con la afinación estándar;
 * - hay repeticiones, saltos, adornos o más de una voz con notas, otro pentagrama de la pista con notas distintas, o un compás
 *   (también uno solo de silencios) no cuadra y no está marcado como anacrusa (V4-D10);
 * - una ligadura une notas con distinta cuerda o traste;
 * - la lista resultante no pasa `revisarListaNotas`.
 * Lo que alphaTab deduce o descarta en silencio (traste, ligaduras abiertas, ornamentos…) lo comprueba `importarMusicXml`
 * sobre el XML crudo.
 */
export function listaDesdePartitura(partitura: model.Score, instrumento: Instrumento, id: string): ListaNotas {
  const afinacion = afinacionDeObra(instrumento, id)
  const pista = partitura.tracks[0]
  const pentagrama = pentagramaDeTusNotas(partitura)
  if (!pista) throw new Error('La partitura no tiene ninguna pista')
  revisarSimplicidad(pista, pentagrama)
  const lista: ListaNotas = {
    id,
    tempo: mapaDeTempo(partitura),
    compas: mapaDeCompas(partitura),
    notas: notasDeLaPista(pentagrama, afinacion),
  }
  const problemas = revisarListaNotas(lista, instrumento)
  if (problemas.length > 0) throw new Error(`${id}: ${problemas.join('; ')}`)
  return lista
}
