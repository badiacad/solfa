import type { AlphaTabApi, model, synth } from '@coderline/alphatab'
import { TICKS_POR_NEGRA } from '../contenido/listaDesdePartitura.ts'
import { PORCENTAJE } from '../comun/numeros.ts'

/**
 * Sonido de la partitura con el reproductor de alphaTab (V4.8b1). Las obras no declaran instrumento: antes de generar
 * el MIDI se fuerza la guitarra de nailon en todas las pistas, que es el único instrumento del SoundFont propio
 * (`public/sonido/guitarra.sf3`, extraído de «MS_General v0.1 alpha», derivado de FluidR3Mono; licencia y créditos en
 * `public/sonido/LICENCIA-FluidR3.txt`).
 * El reproductor no se crea hasta que se pide sonar: el SoundFont no se descarga si nadie escucha.
 */

/** General MIDI: guitarra de nailon (programa 24, banco 0). */
export const PROGRAMA_GUITARRA_NAILON = 24

/** SoundFont propio, servido desde `public/` (nada de CDN). */
export const URL_SONIDO = `${import.meta.env.BASE_URL}sonido/guitarra.sf3`

// Valores de los enums de alphaTab (`model.AutomationType.Instrument`, `synth.PlayerState.Playing`). Se escriben aquí
// porque importar los enums metería alphaTab en el chunk principal: este módulo solo usa sus tipos. Un test los compara
// con los enums reales.
export const AUTOMATIZACION_INSTRUMENTO: model.AutomationType = 2
export const ESTADO_SONANDO: synth.PlayerState = 1

/** Volumen máximo de una pista en el modelo de alphaTab (`playbackInfo.volume`, de 0 a 16). */
export const VOLUMEN_MAXIMO_PISTA = 16

/** La pista 1 es la tuya y la 2, el acompañamiento (V4-D7). */
const PISTA_MIA = 0
const PISTA_ACOMPANAMIENTO = 1

export type EstadoSonido = 'inactivo' | 'cargando' | 'parado' | 'sonando' | 'error'

export interface PreferenciasSonido {
  /** Volumen de la pista 2, de 0 a 100. */
  volumenAcompanamiento: number
  /** Si suena la pista 1. */
  sueneMiParte: boolean
}

/** Lo que el envoltorio usa de la API de alphaTab (así los tests la simulan sin alphaTab). */
export type ApiSonido = Pick<
  AlphaTabApi,
  | 'settings'
  | 'updateSettings'
  | 'scoreLoaded'
  | 'playerReady'
  | 'playerStateChanged'
  | 'player'
  | 'score'
  | 'play'
  | 'pause'
  | 'stop'
  | 'tickPosition'
  | 'playbackSpeed'
  | 'changeTrackVolume'
  | 'changeTrackMute'
>

/** Lo que una pantalla puede pedirle al sonido de una partitura (la ficha y, en V4.8b2, la vista de juego). */
export interface ControlSonido {
  /** Reproduce o pausa; la primera vez crea el reproductor, descarga el SoundFont y suena al estar listo. */
  alternar: () => void
  /** Para y vuelve al principio; si aún se estaba preparando, ya no suena al estar listo. */
  parar: () => void
  /** Lleva la reproducción al pulso indicado, en negras desde el principio (como la lista de notas). Sin efecto hasta que el reproductor está listo. */
  irAPulso: (pulso: number) => void
  /** Velocidad de reproducción: 1 es el tempo de la partitura, 0,5 la mitad. */
  velocidad: (factor: number) => void
}

/** El sonido enganchado a la API: lo que usa el envoltorio `Partitura` además del control de la pantalla. */
export interface SonidoEnganchado extends ControlSonido {
  /** Guarda las preferencias y las aplica si el reproductor ya está listo. */
  aplicar: (preferencias: PreferenciasSonido) => void
  /** Un error que notifica el reproductor (SoundFont o MIDI) es del sonido, no de la partitura: devuelve si lo atiende. */
  atenderError: (error: Error) => boolean
  /** Suelta los manejadores (el reproductor lo destruye `api.destroy()`). */
  destruir: () => void
}

/** Todos los pulsos de la partitura, pista a pista, pentagrama a pentagrama, compás a compás y voz a voz. */
function* pulsosDe(partitura: model.Score): Generator<model.Beat> {
  for (const pista of partitura.tracks) {
    for (const pentagrama of pista.staves) {
      for (const compas of pentagrama.bars) {
        for (const voz of compas.voices) yield* voz.beats
      }
    }
  }
}

/** Pone la guitarra de nailon en cada pista y en sus cambios de instrumento (alphaTab añade uno en el primer pulso). */
export function forzarPrograma(partitura: model.Score, programa: number): void {
  for (const pista of partitura.tracks) pista.playbackInfo.program = programa
  for (const pulso of pulsosDe(partitura)) {
    for (const automatizacion of pulso.automations) {
      if (automatizacion.type === AUTOMATIZACION_INSTRUMENTO) automatizacion.value = programa
    }
  }
}

/** Engancha el sonido a una API de alphaTab ya creada. `alCambiar` recibe cada cambio de estado. */
export function crearSonido(api: ApiSonido, alCambiar: (estado: EstadoSonido) => void, urlSonido: string = URL_SONIDO): SonidoEnganchado {
  let estado: EstadoSonido = 'inactivo'
  let preferencias: PreferenciasSonido | undefined
  let listo = false
  let sonarAlEstarListo = false
  // Errores que el propio reproductor ha notificado (SoundFont o MIDI): alphaTab reenvía esos mismos objetos a `api.error`.
  const erroresDeSonido = new WeakSet<object>()
  let dejarDeEscuchar: Array<() => void> = []

  const cambiar = (nuevo: EstadoSonido) => {
    if (nuevo === estado) return
    estado = nuevo
    alCambiar(nuevo)
  }

  /**
   * Al estar listo, alphaTab pone a cada pista el volumen de su modelo (`playbackInfo.volume / 16`). Por eso el
   * volumen elegido se escribe también en el modelo, y no solo en el canal: valga en el orden que alphaTab aplique
   * el suyo. Solo con el reproductor listo, cuando el MIDI ya está generado: antes, el modelo cambiaría también el
   * volumen MIDI de la pista (CC7) y un 0 % la dejaría muda para siempre.
   */
  const aplicarMezcla = () => {
    if (!listo || !preferencias) return
    const pistas = api.score?.tracks ?? []
    const acompanamiento = pistas[PISTA_ACOMPANAMIENTO]
    const mia = pistas[PISTA_MIA]
    if (acompanamiento) {
      const proporcion = preferencias.volumenAcompanamiento / PORCENTAJE
      acompanamiento.playbackInfo.volume = proporcion * VOLUMEN_MAXIMO_PISTA
      api.changeTrackVolume([acompanamiento], proporcion)
    }
    // Sin acompañamiento (partitura de una sola pista), siempre suena tu parte: si no, no sonaría nada.
    if (mia) api.changeTrackMute([mia], acompanamiento ? !preferencias.sueneMiParte : false)
  }

  const activar = () => {
    cambiar('cargando')
    sonarAlEstarListo = true
    // Sin desplazar la página al sonar (scrollMode): la ficha se sigue usando mientras suena.
    api.settings.fillFromJson({ player: { playerMode: 'EnabledSynthesizer', soundFont: urlSonido, scrollMode: 'Off' } })
    api.updateSettings()
    // Sin workers o sin Web Audio, alphaTab no crea el reproductor (y solo lo anota en la consola).
    if (!api.player) {
      cambiar('error')
      return
    }
    const anotar = (error: object) => {
      erroresDeSonido.add(error)
    }
    dejarDeEscuchar = [api.player.soundFontLoadFailed.on(anotar), api.player.midiLoadFailed.on(anotar)]
  }

  const quitarPartitura = api.scoreLoaded.on((partitura) => forzarPrograma(partitura, PROGRAMA_GUITARRA_NAILON))
  const quitarListo = api.playerReady.on(() => {
    listo = true
    aplicarMezcla()
    if (estado === 'cargando') cambiar('parado')
    if (sonarAlEstarListo) {
      sonarAlEstarListo = false
      api.play()
    }
  })
  // alphaTab avisa del estado actual al suscribirse (pausado, aunque no haya reproductor): hasta que está listo no cuenta.
  const quitarEstado = api.playerStateChanged.on(({ state }) => {
    if (listo && estado !== 'error') cambiar(state === ESTADO_SONANDO ? 'sonando' : 'parado')
  })

  return {
    alternar: () => {
      if (estado === 'inactivo') activar()
      else if (estado === 'parado') api.play()
      else if (estado === 'sonando') api.pause()
    },
    parar: () => {
      sonarAlEstarListo = false
      api.stop()
    },
    irAPulso: (pulso) => {
      api.tickPosition = Math.round(pulso * TICKS_POR_NEGRA)
    },
    velocidad: (factor) => {
      api.playbackSpeed = factor
    },
    aplicar: (nuevas) => {
      preferencias = nuevas
      aplicarMezcla()
    },
    atenderError: (error) => {
      // Solo es del sonido el error que ha notificado el reproductor; el resto (p. ej. de dibujo) es de la partitura.
      if (!erroresDeSonido.has(error)) return false
      cambiar('error')
      return true
    },
    destruir: () => {
      quitarPartitura()
      quitarListo()
      quitarEstado()
      dejarDeEscuchar.forEach((quitar) => quitar())
    },
  }
}
