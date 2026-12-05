import type { model } from '@coderline/alphatab'
import { TICKS_POR_NEGRA } from '../contenido/listaDesdePartitura.ts'
import type { MarcaTira } from '../juego/posicionTira.ts'

/** Lo que se usa del `boundsLookup` de alphaTab: dónde ha dibujado un pulso (así los tests lo simulan). */
export interface BuscadorDePulsos {
  findBeat: (pulso: model.Beat) => { onNotesX: number; visualBounds: { x: number; w: number } } | null
}

/**
 * Las notas de una pista con el sitio donde alphaTab las ha dibujado (V4.9). Se toma el pentagrama de la tablatura, como
 * la lista de notas, y se ignoran los silencios y los pulsos que alphaTab no ha dibujado. Ordenadas por inicio.
 * Los pulsos son los de la lista de notas (`absolutePlaybackStart` en ticks entre ticks por negra).
 */
export function marcasDePista(pista: model.Track, buscador: BuscadorDePulsos): MarcaTira[] {
  const pentagrama = pista.staves.find((candidato) => candidato.showTablature) ?? pista.staves[0]
  const marcas: MarcaTira[] = []
  for (const compas of pentagrama?.bars ?? []) {
    for (const voz of compas.voices) {
      for (const pulso of voz.beats) {
        const dibujo = pulso.isRest ? null : buscador.findBeat(pulso)
        if (!dibujo) continue
        const inicio = pulso.absolutePlaybackStart / TICKS_POR_NEGRA
        marcas.push({
          inicio,
          fin: inicio + pulso.playbackDuration / TICKS_POR_NEGRA,
          x: dibujo.onNotesX,
          izquierda: dibujo.visualBounds.x,
          ancho: dibujo.visualBounds.w,
        })
      }
    }
  }
  return marcas.sort((a, b) => a.inicio - b.inicio)
}
