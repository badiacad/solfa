// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Partitura } from './Partitura.tsx'
import type { MotorAlphaTab } from './cargar.ts'
import type { ControlSonido } from './sonido.ts'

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

/** alphaTab simulado: guarda los ajustes, lo cargado y los manejadores, y cuenta las llamadas. */
class ApiFalsa {
  static instancias: ApiFalsa[] = []
  readonly settings = { fillFromJson: vi.fn() }
  readonly load = vi.fn<(datos: Uint8Array) => boolean>(() => true)
  readonly updateSettings = vi.fn(() => {
    this.player = { soundFontLoadFailed: new Emisor<Error>(), midiLoadFailed: new Emisor<Error>() }
  })
  readonly render = vi.fn()
  readonly destroy = vi.fn()
  private readonly dibujo = new Set<() => void>()
  private readonly errores = new Set<(error: Error) => void>()
  readonly postRenderFinished = { on: (fn: () => void) => (this.dibujo.add(fn), () => this.dibujo.delete(fn)) }
  readonly error = { on: (fn: (error: Error) => void) => (this.errores.add(fn), () => this.errores.delete(fn)) }
  // Lo que usa el sonido (src/notation/sonido.ts): el reproductor se "crea" al actualizar los ajustes.
  readonly scoreLoaded = new Emisor<unknown>()
  readonly playerReady = new Emisor()
  readonly playerStateChanged = new Emisor<{ state: number }>()
  player: { soundFontLoadFailed: Emisor<Error>; midiLoadFailed: Emisor<Error> } | null = null
  readonly score = { tracks: [{ playbackInfo: { program: 0, volume: 15 }, staves: [] }, { playbackInfo: { program: 0, volume: 15 }, staves: [] }] }
  readonly play = vi.fn()
  readonly pause = vi.fn()
  readonly stop = vi.fn()
  boundsLookup: unknown = null
  tickPosition = 0
  playbackSpeed = 1
  readonly changeTrackVolume = vi.fn()
  readonly changeTrackMute = vi.fn()

  readonly ajustes: unknown

  constructor(_elemento: HTMLElement, ajustes: unknown) {
    this.ajustes = ajustes
    ApiFalsa.instancias.push(this)
  }

  terminarDeDibujar() {
    this.dibujo.forEach((fn) => fn())
  }

  get oyentesDeError() {
    return this.errores.size
  }

  fallar(error: Error) {
    this.errores.forEach((fn) => fn(error))
  }
}

const motor = { AlphaTabApi: ApiFalsa, fuenteNotacion: '/assets/Bravura.woff2' } as unknown as MotorAlphaTab
const cargarMotor = () => Promise.resolve(motor)
const ultima = () => ApiFalsa.instancias.at(-1)!

beforeEach(() => {
  ApiFalsa.instancias = []
  // jsdom no resuelve `var()` ni `light-dark()`: la sonda devuelve un color según el tema activo.
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    () => ({ color: document.documentElement.dataset.tema === 'oscuro' ? 'rgb(241, 233, 220)' : 'rgb(43, 36, 32)', fontFamily: '"Source Sans 3 Variable", system-ui', fontSize: '14px' }) as CSSStyleDeclaration,
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.tema
})

describe('Partitura', () => {
  it('carga el MusicXML (texto) y pide pentagrama con tablatura, con la fuente propia', async () => {
    render(<Partitura musicXml="<score-partwise/>" cargarMotor={cargarMotor} />)

    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    expect(new TextDecoder().decode(ultima().load.mock.calls[0]![0])).toBe('<score-partwise/>')
    const ajustes = ultima().ajustes as { core: { smuflFontSources: Map<string, string> }; display: { staveProfile: string } }
    expect(ajustes.display.staveProfile).toBe('ScoreTab')
    expect(ajustes.core.smuflFontSources.get('woff2')).toBe('/assets/Bravura.woff2')
  })

  it('acepta bytes (ArrayBuffer) tal cual', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer
    render(<Partitura musicXml={bytes} cargarMotor={cargarMotor} />)

    await waitFor(() => expect(ultima().load).toHaveBeenCalled())
    expect(Array.from(ultima().load.mock.calls[0]![0])).toEqual([1, 2, 3])
  })

  it('lleva los colores del tema a los ajustes de alphaTab', async () => {
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)

    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(1))
    const { resources } = (ultima().ajustes as { display: { resources: Record<string, unknown> } }).display
    expect(resources.mainGlyphColor).toBe('rgb(43, 36, 32)')
    expect(resources.tablatureFont).toMatchObject({ families: [String.raw`Source\ Sans\ 3\ Variable`, 'system-ui'], size: 14 })
  })

  it('vuelve a dibujar con los colores nuevos cuando cambia el tema', async () => {
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))

    act(() => {
      document.documentElement.dataset.tema = 'oscuro'
    })

    await waitFor(() => expect(ultima().render).toHaveBeenCalledTimes(1))
    const json = ultima().settings.fillFromJson.mock.calls[0]![0] as { display: { resources: { mainGlyphColor: string } } }
    expect(json.display.resources.mainGlyphColor).toBe('rgb(241, 233, 220)')
    expect(ultima().updateSettings).toHaveBeenCalledTimes(1)
  })

  it('por defecto dibuja en páginas, con carga perezosa; la disposición horizontal (tira) la dibuja en una línea entera', async () => {
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} disposicion="horizontal" />)

    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(2))
    type Ajustes = { core: { enableLazyLoading?: boolean }; display: { layoutMode?: string } }
    const [pagina, horizontal] = ApiFalsa.instancias.map((api) => api.ajustes as Ajustes)
    expect(pagina!.display.layoutMode).toBeUndefined()
    expect(pagina!.core.enableLazyLoading).toBeUndefined()
    expect(horizontal!.display.layoutMode).toBe('Horizontal')
    expect(horizontal!.core.enableLazyLoading).toBe(false)
  })

  it('al dibujar entrega dónde ha quedado cada nota de la primera pista, solo si se pide', async () => {
    const alMarcar = vi.fn()
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} alMarcar={alMarcar} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    const nota = { isRest: false, absolutePlaybackStart: 960, playbackDuration: 960 }
    ultima().score.tracks[0]!.staves = [{ showTablature: true, bars: [{ voices: [{ beats: [nota] }] }] }] as never
    ultima().boundsLookup = { findBeat: () => ({ onNotesX: 40, visualBounds: { x: 30, w: 20 } }) }

    act(() => ultima().terminarDeDibujar())

    expect(alMarcar).toHaveBeenCalledWith([{ inicio: 1, fin: 2, x: 40, izquierda: 30, ancho: 20 }])
    cleanup()
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    ultima().boundsLookup = { findBeat: () => null }
    expect(() => act(() => ultima().terminarDeDibujar())).not.toThrow()
  })

  it('avisa al terminar de dibujar y marca el contenedor', async () => {
    const alDibujar = vi.fn()
    const { container } = render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} alDibujar={alDibujar} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    expect(container.firstElementChild?.getAttribute('data-dibujada')).toBe('false')

    act(() => ultima().terminarDeDibujar())

    expect(alDibujar).toHaveBeenCalledTimes(1)
    expect(container.firstElementChild?.getAttribute('data-dibujada')).toBe('true')
  })

  it('avisa si alphaTab no entiende el archivo', async () => {
    const alFallar = vi.fn()
    render(<Partitura musicXml="roto" cargarMotor={cargarMotor} alFallar={alFallar} />)
    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(1))

    ultima().fallar(new Error('formato no válido'))

    expect(alFallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'formato no válido' }))
  })

  it('avisa si alphaTab no se puede descargar (sin red)', async () => {
    const alFallar = vi.fn()
    render(<Partitura musicXml="<x/>" cargarMotor={() => Promise.reject(new Error('sin red'))} alFallar={alFallar} />)

    await waitFor(() => expect(alFallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'sin red' })))
  })

  it('al desmontar destruye la API y deja de reaccionar al tema', async () => {
    const { unmount } = render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(1))
    const api = ultima()

    unmount()
    document.documentElement.dataset.tema = 'oscuro'
    // El observador avisa en una microtarea: se espera a que hubiera llegado el aviso.
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver))
    })

    expect(api.destroy).toHaveBeenCalledTimes(1)
    expect(api.render).not.toHaveBeenCalled()
    expect(api.oyentesDeError).toBe(0)
  })

  it('si se desmonta antes de que alphaTab se descargue, no llega a crear la API', async () => {
    let terminar: (motor: MotorAlphaTab) => void = () => {}
    const { unmount } = render(<Partitura musicXml="<x/>" cargarMotor={() => new Promise((resolver) => (terminar = resolver))} />)

    unmount()
    await act(async () => terminar(motor))

    expect(ApiFalsa.instancias).toHaveLength(0)
  })

  it('con un MusicXML distinto carga la nueva partitura sin destruir ni recrear la API', async () => {
    const { rerender } = render(<Partitura musicXml="<a/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    const api = ultima()

    rerender(<Partitura musicXml="<b/>" cargarMotor={cargarMotor} />)

    await waitFor(() => expect(api.load).toHaveBeenCalledTimes(2))
    expect(new TextDecoder().decode(api.load.mock.calls[1]![0])).toBe('<b/>')
    expect(ApiFalsa.instancias).toHaveLength(1)
    expect(api.destroy).not.toHaveBeenCalled()
  })

  it('un `cargarMotor` nuevo en cada render no recrea la API', async () => {
    const { rerender } = render(<Partitura musicXml="<a/>" cargarMotor={() => Promise.resolve(motor)} />)
    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(1))

    rerender(<Partitura musicXml="<a/>" cargarMotor={() => Promise.resolve(motor)} />)

    expect(ApiFalsa.instancias).toHaveLength(1)
    expect(ultima().destroy).not.toHaveBeenCalled()
  })

  it('no redibuja al cambiar de tema si `load` no ha cargado ninguna partitura', async () => {
    const { rerender } = render(<Partitura musicXml="<a/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    ultima().load.mockReturnValue(false)
    rerender(<Partitura musicXml="<b/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(2))

    act(() => {
      document.documentElement.dataset.tema = 'oscuro'
    })

    await waitFor(() => expect(ultima().updateSettings).toHaveBeenCalledTimes(1))
    expect(ultima().render).not.toHaveBeenCalled()
  })

  it('avisa de que se puede escuchar tras el primer dibujo, una sola vez', async () => {
    const alCambiarSonido = vi.fn()
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} alCambiarSonido={alCambiarSonido} />)
    await waitFor(() => expect(ultima().load).toHaveBeenCalledTimes(1))
    expect(alCambiarSonido).not.toHaveBeenCalled()

    act(() => ultima().terminarDeDibujar())
    act(() => ultima().terminarDeDibujar())

    expect(alCambiarSonido.mock.calls).toEqual([['inactivo']])
  })

  /** Pinta la partitura y devuelve el control del sonido que entrega `alListo`. */
  async function conControl(props: Partial<Parameters<typeof Partitura>[0]> = {}) {
    let control: ControlSonido | undefined
    const vista = render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} alListo={(c) => (control = c)} {...props} />)
    await waitFor(() => expect(control).toBeDefined())
    return { ...vista, control: control!, api: ultima() }
  }

  it('entrega el control del sonido una vez creada la API, sin lo interno del envoltorio', async () => {
    const alListo = vi.fn()
    render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} alListo={alListo} />)

    await waitFor(() => expect(alListo).toHaveBeenCalledTimes(1))
    expect(Object.keys(alListo.mock.calls[0]![0] as object).sort()).toEqual(['alternar', 'irAPulso', 'parar', 'velocidad'])
  })

  it('con el control reproduce la obra con la guitarra forzada y las preferencias de sonido', async () => {
    const alCambiarSonido = vi.fn()
    const { control, api } = await conControl({ sonido: { volumenAcompanamiento: 70, sueneMiParte: false }, alCambiarSonido })
    api.scoreLoaded.emitir(api.score)
    expect(api.score.tracks.map((t) => t.playbackInfo.program)).toEqual([24, 24])

    act(() => control.alternar())
    act(() => api.playerReady.emitir())

    expect(api.settings.fillFromJson).toHaveBeenCalledWith({ player: expect.objectContaining({ playerMode: 'EnabledSynthesizer', soundFont: '/sonido/guitarra.sf3' }) })
    expect(api.changeTrackVolume).toHaveBeenCalledWith([api.score.tracks[1]], 0.7)
    expect(api.score.tracks[1]!.playbackInfo.volume).toBeCloseTo(11.2)
    expect(api.changeTrackMute).toHaveBeenCalledWith([api.score.tracks[0]], true)
    expect(api.play).toHaveBeenCalledTimes(1)
    expect(alCambiarSonido.mock.calls).toEqual([['cargando'], ['parado']])
  })

  it('con el control para, va a un pulso y cambia la velocidad', async () => {
    const { control, api } = await conControl()

    control.parar()
    control.irAPulso(4)
    control.velocidad(0.75)

    expect(api.stop).toHaveBeenCalledTimes(1)
    expect(api.tickPosition).toBe(3840)
    expect(api.playbackSpeed).toBe(0.75)
  })

  it('aplica los cambios de las preferencias de sonido', async () => {
    const { control, api, rerender } = await conControl({ sonido: { volumenAcompanamiento: 70, sueneMiParte: false } })
    act(() => control.alternar())
    act(() => api.playerReady.emitir())

    rerender(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} sonido={{ volumenAcompanamiento: 30, sueneMiParte: true }} />)

    expect(api.changeTrackVolume).toHaveBeenLastCalledWith([api.score.tracks[1]], 0.3)
    expect(api.changeTrackMute).toHaveBeenLastCalledWith([api.score.tracks[0]], false)
  })

  it.each([
    ['mientras se prepara', false],
    ['con el reproductor listo', true],
  ])('un fallo con el reproductor creado avisa del sonido, no de la partitura (%s)', async (_caso, estarListo) => {
    const alFallar = vi.fn()
    const alCambiarSonido = vi.fn()
    const { control, api } = await conControl({ alFallar, alCambiarSonido })

    act(() => control.alternar())
    if (estarListo) act(() => api.playerReady.emitir())
    // Como alphaTab: el reproductor avisa y reenvía ese mismo error a `api.error`.
    const error = new Error('SoundFont')
    act(() => {
      api.player!.soundFontLoadFailed.emitir(error)
      api.fallar(error)
    })

    expect(alFallar).not.toHaveBeenCalled()
    expect(alCambiarSonido).toHaveBeenLastCalledWith('error')
  })

  it('un error de dibujo con el reproductor creado es de la partitura y no cambia el sonido', async () => {
    const alFallar = vi.fn()
    const alCambiarSonido = vi.fn()
    const { control, api } = await conControl({ alFallar, alCambiarSonido })
    act(() => control.alternar())
    act(() => api.playerReady.emitir())
    alCambiarSonido.mockClear()

    act(() => api.fallar(new Error('render')))

    expect(alFallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'render' }))
    expect(alCambiarSonido).not.toHaveBeenCalledWith('error')
  })

  it('un fallo de dibujo mientras la partitura carga, sin haber pedido sonar, es de la partitura', async () => {
    const alFallar = vi.fn()
    const alCambiarSonido = vi.fn()
    const { api } = await conControl({ alFallar, alCambiarSonido })

    act(() => api.fallar(new Error('formato no válido')))

    expect(alFallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'formato no válido' }))
    expect(alCambiarSonido).not.toHaveBeenCalled()
  })

  it('al desmontar suelta también los manejadores del sonido', async () => {
    const { unmount } = render(<Partitura musicXml="<x/>" cargarMotor={cargarMotor} />)
    await waitFor(() => expect(ApiFalsa.instancias).toHaveLength(1))
    const api = ultima()

    unmount()

    expect(api.scoreLoaded.manejadores.size).toBe(0)
    expect(api.playerReady.manejadores.size).toBe(0)
    expect(api.playerStateChanged.manejadores.size).toBe(0)
  })

  it('si `cargarMotor` rechaza después de desmontar, no avisa', async () => {
    const alFallar = vi.fn()
    let rechazar: (error: Error) => void = () => {}
    const { unmount } = render(<Partitura musicXml="<x/>" cargarMotor={() => new Promise((_, rechazo) => (rechazar = rechazo))} alFallar={alFallar} />)

    unmount()
    await act(async () => rechazar(new Error('sin red')))

    expect(alFallar).not.toHaveBeenCalled()
  })
})
