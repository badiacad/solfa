import type { model } from '@coderline/alphatab'
import { describe, expect, it } from 'vitest'
import { marcasDePista, type BuscadorDePulsos } from './marcas.ts'

const TICKS = 960

function pulso(inicio: number, duracion: number, esSilencio = false) {
  return { isRest: esSilencio, absolutePlaybackStart: inicio * TICKS, playbackDuration: duracion * TICKS } as unknown as model.Beat
}

function pistaCon(pulsos: model.Beat[], conTablatura = true) {
  const compas = { voices: [{ beats: pulsos }] }
  return { staves: [{ showTablature: conTablatura, bars: [compas] }] } as unknown as model.Track
}

describe('marcasDePista', () => {
  it('da el inicio, el fin y el sitio dibujado de cada nota, sin silencios', () => {
    const notas = [pulso(0, 1), pulso(1, 1, true), pulso(2, 2)]
    const buscador: BuscadorDePulsos = {
      findBeat: (beat) => ({ onNotesX: beat.absolutePlaybackStart / 10, visualBounds: { x: beat.absolutePlaybackStart / 10 - 5, w: 10 } }),
    }

    expect(marcasDePista(pistaCon(notas), buscador)).toEqual([
      { inicio: 0, fin: 1, x: 0, izquierda: -5, ancho: 10 },
      { inicio: 2, fin: 4, x: 192, izquierda: 187, ancho: 10 },
    ])
  })

  it('ignora lo que alphaTab no ha dibujado y no falla sin pentagramas', () => {
    expect(marcasDePista(pistaCon([pulso(0, 1)]), { findBeat: () => null })).toEqual([])
    expect(marcasDePista({ staves: [] } as unknown as model.Track, { findBeat: () => null })).toEqual([])
  })
})
