// @vitest-environment jsdom
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Partitura } from './Partitura.tsx'
import type { MotorAlphaTab } from './cargar.ts'

/** alphaTab simulado: guarda los ajustes, lo cargado y los manejadores, y cuenta las llamadas. */
class ApiFalsa {
  static instancias: ApiFalsa[] = []
  readonly settings = { fillFromJson: vi.fn() }
  readonly load = vi.fn<(datos: Uint8Array) => boolean>(() => true)
  readonly updateSettings = vi.fn()
  readonly render = vi.fn()
  readonly destroy = vi.fn()
  private readonly dibujo = new Set<() => void>()
  private readonly errores = new Set<(error: Error) => void>()
  readonly postRenderFinished = { on: (fn: () => void) => (this.dibujo.add(fn), () => this.dibujo.delete(fn)) }
  readonly error = { on: (fn: (error: Error) => void) => (this.errores.add(fn), () => this.errores.delete(fn)) }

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

  it('si `cargarMotor` rechaza después de desmontar, no avisa', async () => {
    const alFallar = vi.fn()
    let rechazar: (error: Error) => void = () => {}
    const { unmount } = render(<Partitura musicXml="<x/>" cargarMotor={() => new Promise((_, rechazo) => (rechazar = rechazo))} alFallar={alFallar} />)

    unmount()
    await act(async () => rechazar(new Error('sin red')))

    expect(alFallar).not.toHaveBeenCalled()
  })
})
