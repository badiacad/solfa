import { model, synth, type model as Modelo } from '@coderline/alphatab'
import { describe, expect, it, vi } from 'vitest'
import {
  AUTOMATIZACION_INSTRUMENTO,
  crearSonido,
  ESTADO_SONANDO,
  forzarPrograma,
  PROGRAMA_GUITARRA_NAILON,
  VOLUMEN_MAXIMO_PISTA,
  type ApiSonido,
  type EstadoSonido,
} from './sonido.ts'

const INSTRUMENTO = model.AutomationType.Instrument
const VOLUMEN = model.AutomationType.Volume
const SONANDO = synth.PlayerState.Playing
const PAUSADO = synth.PlayerState.Paused
/** Volumen de pista por defecto de alphaTab (`PlaybackInformation.volume`). */
const VOLUMEN_POR_DEFECTO = 15

/** Emisor de eventos como los de alphaTab: `on` devuelve la función que quita el manejador. */
class Emisor<T = void> {
  readonly manejadores = new Set<(valor: T) => void>()
  on = (manejador: (valor: T) => void) => {
    this.manejadores.add(manejador)
    return () => this.manejadores.delete(manejador)
  }
  emitir(valor: T) {
    this.manejadores.forEach((manejador) => manejador(valor))
  }
}

const pista = (indice: number) => ({
  index: indice,
  playbackInfo: { program: 0, volume: VOLUMEN_POR_DEFECTO, primaryChannel: indice * 2, secondaryChannel: indice * 2 + 1 },
  staves: [
    { bars: [{ voices: [{ beats: [{ automations: [{ type: INSTRUMENTO, value: 0 }, { type: VOLUMEN, value: 0 }] }] }, { beats: [{ automations: [] }] }] }] },
    { bars: [{ voices: [{ beats: [{ automations: [] }, { automations: [{ type: INSTRUMENTO, value: 0 }] }] }] }] },
  ],
})

type Pista = ReturnType<typeof pista>

/**
 * API de alphaTab simulada: solo lo que usa el envoltorio, con espías. Guarda el volumen de cada canal del sintetizador.
 * `listo()` reproduce lo que hace alphaTab al estar listo para sonar: avisa a los manejadores de `playerReady` y pone a
 * cada pista el volumen de su modelo (`playbackInfo.volume / 16`), antes o después según `volumenDeAlphaTab`.
 */
function apiFalsa({ conReproductor = true, pistas = 2, volumenDeAlphaTab = 'despues' as 'antes' | 'despues' } = {}) {
  const score = { tracks: Array.from({ length: pistas }, (_, indice) => pista(indice)) }
  const canales = new Map<number, number>()
  const ponerVolumen = (lista: Pista[], volumen: number) => {
    for (const { playbackInfo } of lista) {
      canales.set(playbackInfo.primaryChannel, volumen)
      canales.set(playbackInfo.secondaryChannel, volumen)
    }
  }
  const api = {
    settings: { fillFromJson: vi.fn() },
    updateSettings: vi.fn(),
    scoreLoaded: new Emisor<Modelo.Score>(),
    playerReady: new Emisor(),
    playerStateChanged: new Emisor<{ state: number }>(),
    player: null as { soundFontLoadFailed: Emisor<Error>; midiLoadFailed: Emisor<Error> } | null,
    score,
    play: vi.fn(() => true),
    pause: vi.fn(),
    stop: vi.fn(),
    tickPosition: 0,
    playbackSpeed: 1,
    changeTrackVolume: vi.fn(ponerVolumen),
    changeTrackMute: vi.fn(),
  }
  api.updateSettings.mockImplementation(() => {
    if (conReproductor) api.player = { soundFontLoadFailed: new Emisor<Error>(), midiLoadFailed: new Emisor<Error>() }
  })
  const volumenDelModelo = () => score.tracks.forEach((t) => ponerVolumen([t], t.playbackInfo.volume / VOLUMEN_MAXIMO_PISTA))
  const listo = () => {
    if (volumenDeAlphaTab === 'antes') volumenDelModelo()
    api.playerReady.emitir()
    if (volumenDeAlphaTab === 'despues') volumenDelModelo()
  }
  return { api, canales, listo }
}

function preparar(opciones?: Parameters<typeof apiFalsa>[0]) {
  const falsa = apiFalsa(opciones)
  const estados: EstadoSonido[] = []
  const control = crearSonido(falsa.api as unknown as ApiSonido, (estado) => estados.push(estado), '/sonido/prueba.sf3')
  return { ...falsa, control, estados }
}

const PREFERENCIAS = { volumenAcompanamiento: 40, sueneMiParte: false }

describe('valores de alphaTab escritos a mano', () => {
  it('coinciden con los enums reales de alphaTab', () => {
    expect(AUTOMATIZACION_INSTRUMENTO).toBe(model.AutomationType.Instrument)
    expect(ESTADO_SONANDO).toBe(synth.PlayerState.Playing)
  })

  it('el volumen máximo de pista es el que alphaTab divide al estar listo, y el de por defecto el de su modelo', () => {
    expect(VOLUMEN_MAXIMO_PISTA).toBe(16)
    expect(new model.PlaybackInformation().volume).toBe(VOLUMEN_POR_DEFECTO)
  })
})

describe('forzarPrograma', () => {
  it('pone el programa en cada pista y en todos sus cambios de instrumento, sin tocar otras automatizaciones', () => {
    const { score } = apiFalsa().api

    forzarPrograma(score as unknown as Modelo.Score, PROGRAMA_GUITARRA_NAILON)

    for (const { playbackInfo, staves } of score.tracks) {
      expect(playbackInfo.program).toBe(24)
      expect(staves[0]!.bars[0]!.voices[0]!.beats[0]!.automations).toEqual([
        { type: INSTRUMENTO, value: 24 },
        { type: VOLUMEN, value: 0 },
      ])
      // Segundo pentagrama, segundo pulso: el recorrido llega a todos los pulsos.
      expect(staves[1]!.bars[0]!.voices[0]!.beats[1]!.automations).toEqual([{ type: INSTRUMENTO, value: 24 }])
    }
  })
})

describe('crearSonido', () => {
  it('fuerza la guitarra de nailon en cada partitura que carga alphaTab', () => {
    const { api } = preparar()

    api.scoreLoaded.emitir(api.score as unknown as Modelo.Score)

    expect(api.score.tracks.map((t) => t.playbackInfo.program)).toEqual([24, 24])
  })

  it('no crea el reproductor ni descarga el sonido hasta que se pide, ni toca el volumen del modelo', () => {
    const { api, control } = preparar()
    api.scoreLoaded.emitir(api.score as unknown as Modelo.Score)

    control.aplicar(PREFERENCIAS)

    expect(api.settings.fillFromJson).not.toHaveBeenCalled()
    expect(api.updateSettings).not.toHaveBeenCalled()
    expect(api.changeTrackVolume).not.toHaveBeenCalled()
    // El MIDI se genera con el volumen del modelo (CC7): no se cambia antes de estar listo.
    expect(api.score.tracks[1]!.playbackInfo.volume).toBe(VOLUMEN_POR_DEFECTO)
  })

  it('al pedirlo activa el sintetizador con el SoundFont local y suena en cuanto está listo, con la mezcla', () => {
    const { api, control, estados, listo } = preparar()
    control.aplicar(PREFERENCIAS)

    control.alternar()

    expect(api.settings.fillFromJson).toHaveBeenCalledWith({ player: { playerMode: 'EnabledSynthesizer', soundFont: '/sonido/prueba.sf3', scrollMode: 'Off' } })
    expect(api.updateSettings).toHaveBeenCalledTimes(1)
    expect(estados).toEqual(['cargando'])
    expect(api.play).not.toHaveBeenCalled()

    listo()

    expect(api.changeTrackVolume).toHaveBeenCalledWith([api.score.tracks[1]], 0.4)
    expect(api.changeTrackMute).toHaveBeenCalledWith([api.score.tracks[0]], true)
    expect(api.play).toHaveBeenCalledTimes(1)
    api.playerStateChanged.emitir({ state: SONANDO })
    expect(estados).toEqual(['cargando', 'parado', 'sonando'])
  })

  it.each([
    ['después de los manejadores', 'despues'],
    ['antes de los manejadores', 'antes'],
  ] as const)('el volumen elegido gana al de alphaTab al estar listo (alphaTab pone el suyo %s)', (_caso, volumenDeAlphaTab) => {
    for (const [elegido, esperado] of [
      [0, 0],
      [30, 0.3],
    ]) {
      const { api, control, canales, listo } = preparar({ volumenDeAlphaTab })
      control.aplicar({ volumenAcompanamiento: elegido!, sueneMiParte: false })
      control.alternar()

      listo()

      const { primaryChannel, secondaryChannel } = api.score.tracks[1]!.playbackInfo
      expect(canales.get(primaryChannel)).toBeCloseTo(esperado!)
      expect(canales.get(secondaryChannel)).toBeCloseTo(esperado!)
      // La pista 1 conserva el volumen de su modelo.
      expect(canales.get(api.score.tracks[0]!.playbackInfo.primaryChannel)).toBeCloseTo(VOLUMEN_POR_DEFECTO / VOLUMEN_MAXIMO_PISTA)
    }
  })

  it('un cambio de volumen con el reproductor listo se oye al momento y sigue valiendo si alphaTab vuelve a estar listo', () => {
    const { api, control, canales, listo } = preparar()
    control.aplicar(PREFERENCIAS)
    control.alternar()
    listo()

    control.aplicar({ volumenAcompanamiento: 30, sueneMiParte: false })
    const canal = api.score.tracks[1]!.playbackInfo.primaryChannel
    expect(canales.get(canal)).toBeCloseTo(0.3)

    listo()
    expect(canales.get(canal)).toBeCloseTo(0.3)
  })

  it('no cuenta los avisos de estado antes de estar listo (alphaTab avisa al suscribirse)', () => {
    const { api, control, estados } = preparar()

    api.playerStateChanged.emitir({ state: PAUSADO })
    control.alternar()
    api.playerStateChanged.emitir({ state: PAUSADO })

    expect(estados).toEqual(['cargando'])
    expect(api.updateSettings).toHaveBeenCalledTimes(1)
    expect(api.play).not.toHaveBeenCalled()
  })

  it('con el reproductor listo, alterna entre pausar y reproducir según el estado', () => {
    const { api, control, estados, listo } = preparar()
    control.alternar()
    listo()
    api.playerStateChanged.emitir({ state: SONANDO })

    control.alternar()
    expect(api.pause).toHaveBeenCalledTimes(1)
    api.playerStateChanged.emitir({ state: PAUSADO })

    control.alternar()
    expect(api.play).toHaveBeenCalledTimes(2)
    expect(api.updateSettings).toHaveBeenCalledTimes(1)
    expect(estados.at(-1)).toBe('parado')
  })

  it('aplica al momento los cambios de «que suene mi parte» si ya está listo', () => {
    const { api, control, listo } = preparar()
    control.alternar()
    listo()

    control.aplicar({ volumenAcompanamiento: 100, sueneMiParte: true })

    expect(api.changeTrackVolume).toHaveBeenLastCalledWith([api.score.tracks[1]], 1)
    expect(api.changeTrackMute).toHaveBeenLastCalledWith([api.score.tracks[0]], false)
  })

  it('con una sola pista no toca el acompañamiento', () => {
    const { api, control, listo } = preparar({ pistas: 1 })
    control.aplicar(PREFERENCIAS)
    control.alternar()

    listo()

    expect(api.changeTrackVolume).not.toHaveBeenCalled()
    // Sin acompañamiento, tu parte suena siempre aunque esté callada.
    expect(api.changeTrackMute).toHaveBeenCalledWith([api.score.tracks[0]], false)
  })

  it('si alphaTab no puede crear el reproductor, pasa a error y ya no reacciona; sus errores siguen siendo de la partitura', () => {
    const { api, control, estados } = preparar({ conReproductor: false })

    control.alternar()
    control.alternar()

    expect(estados).toEqual(['cargando', 'error'])
    expect(api.updateSettings).toHaveBeenCalledTimes(1)
    expect(api.play).not.toHaveBeenCalled()
    expect(control.atenderError(new Error('dibujo'))).toBe(false)
  })

  it('antes de pedir sonar, un error es de la partitura', () => {
    const { control, estados } = preparar()

    expect(control.atenderError(new Error('formato no válido'))).toBe(false)
    expect(estados).toEqual([])
  })

  it.each([
    ['mientras se prepara', false],
    ['con el reproductor listo', true],
  ])('un error de SoundFont o de MIDI es del sonido (%s)', (_caso, estarListo) => {
    const { api, control, estados, listo } = preparar()
    control.alternar()
    if (estarListo) listo()
    const deSoundFont = new Error('SoundFont')
    const deMidi = new Error('MIDI')

    api.player!.soundFontLoadFailed.emitir(deSoundFont)
    expect(control.atenderError(deSoundFont)).toBe(true)
    expect(estados.at(-1)).toBe('error')

    api.playerStateChanged.emitir({ state: SONANDO })
    expect(estados.at(-1)).toBe('error')
    api.player!.midiLoadFailed.emitir(deMidi)
    expect(control.atenderError(deMidi)).toBe(true)
  })

  it('un error de render tras activar va a alFallar y no cambia el estado del sonido', () => {
    const { control, estados, listo } = preparar()
    control.alternar()
    listo()

    expect(control.atenderError(new Error('render'))).toBe(false)
    expect(estados).toEqual(['cargando', 'parado'])
  })

  it('al destruir deja de escuchar al reproductor', () => {
    const { api, control } = preparar()
    control.alternar()

    control.destruir()

    expect(api.player!.soundFontLoadFailed.manejadores.size).toBe(0)
    expect(api.player!.midiLoadFailed.manejadores.size).toBe(0)
  })

  it('en error, alternar no hace nada', () => {
    const { api, control, estados, listo } = preparar()
    control.alternar()
    listo()
    const error = new Error('SoundFont')
    api.player!.soundFontLoadFailed.emitir(error)
    control.atenderError(error)
    api.play.mockClear()

    control.alternar()

    expect(api.play).not.toHaveBeenCalled()
    expect(api.pause).not.toHaveBeenCalled()
    expect(api.updateSettings).toHaveBeenCalledTimes(1)
    expect(estados.at(-1)).toBe('error')
  })

  it('parar detiene el reproductor y, si aún se preparaba, ya no suena al estar listo', () => {
    const { api, control, estados, listo } = preparar()
    control.alternar()

    control.parar()
    listo()

    expect(api.stop).toHaveBeenCalledTimes(1)
    expect(api.play).not.toHaveBeenCalled()
    expect(estados).toEqual(['cargando', 'parado'])
  })

  it('irAPulso lleva la reproducción al pulso en negras (960 ticks por negra)', () => {
    const { api, control } = preparar()

    control.irAPulso(0)
    expect(api.tickPosition).toBe(0)
    control.irAPulso(2.5)
    expect(api.tickPosition).toBe(2400)
  })

  it('velocidad cambia la velocidad de reproducción', () => {
    const { api, control } = preparar()

    control.velocidad(0.5)

    expect(api.playbackSpeed).toBe(0.5)
  })

  it('al destruirse suelta todos sus manejadores', () => {
    const { api, control } = preparar()

    control.destruir()

    expect(api.scoreLoaded.manejadores.size).toBe(0)
    expect(api.playerReady.manejadores.size).toBe(0)
    expect(api.playerStateChanged.manejadores.size).toBe(0)
  })

  it('destruido mientras se prepara, ya no cambia de estado ni suena', () => {
    const { api, control, estados, listo } = preparar()
    control.alternar()

    control.destruir()
    listo()
    api.playerStateChanged.emitir({ state: SONANDO })

    expect(estados).toEqual(['cargando'])
    expect(api.play).not.toHaveBeenCalled()
  })
})
