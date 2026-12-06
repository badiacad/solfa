// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { leerAjustes } from '../../data/ajustes.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import type { RelojJuego } from '../../juego/acompanamiento.ts'
import type { ControlSonido, EstadoSonido, PreferenciasSonido } from '../../notation/sonido.ts'
import { Acompanamiento } from './Acompanamiento.tsx'
import { PantallaEmpezar } from './Comunes.tsx'

// Partitura simulada (alphaTab no corre en jsdom): entrega un reproductor falso que anota las órdenes, guarda las
// preferencias recibidas y deja avisar de cada estado del sonido o de un fallo, como la real.
const simulada = vi.hoisted(() => ({
  ordenes: [] as string[],
  sonido: undefined as PreferenciasSonido | undefined,
  avisar: (_estado: EstadoSonido) => {},
  fallar: () => {},
  bytes: undefined as number | undefined,
}))
vi.mock('../../notation/Partitura.tsx', async () => {
  const { useEffect } = await import('react')
  interface Props {
    musicXml: ArrayBuffer
    alFallar?: (e: Error) => void
    sonido?: PreferenciasSonido
    alCambiarSonido?: (estado: EstadoSonido) => void
    alListo?: (control: ControlSonido) => void
  }
  return {
    Partitura: ({ musicXml, alFallar, sonido, alCambiarSonido, alListo }: Props) => {
      simulada.bytes = musicXml.byteLength
      simulada.sonido = sonido
      simulada.avisar = (estado) => alCambiarSonido?.(estado)
      simulada.fallar = () => alFallar?.(new Error('alphaTab'))
      useEffect(() => {
        alListo?.({
          alternar: () => simulada.ordenes.push('alternar'),
          parar: () => simulada.ordenes.push('parar'),
          irAPulso: (pulso) => simulada.ordenes.push(`irAPulso ${pulso}`),
          velocidad: (factor) => simulada.ordenes.push(`velocidad ${factor}`),
        })
      }, [alListo])
      return <div data-testid="partitura" />
    },
  }
})

const ARCHIVO = 'obra.oda-a-la-alegria.gtr'
const AURICULARES = 'Mejor con auriculares: si el acompañamiento suena por el altavoz, el micrófono puede oírlo.'
const AVISO = 'No se ha podido preparar el acompañamiento. Puedes tocar igual, sin él.'
const CLAVE_AURICULARES = 'solfa.avisoAuriculares'
const AVISO_TIRA = 'No se ha podido dibujar la partitura. Puedes tocar igual.'
const MUSICXML = new TextEncoder().encode('<score-partwise/>').buffer as ArrayBuffer

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  sessionStorage.clear()
  simulada.ordenes = []
  simulada.sonido = undefined
  simulada.bytes = undefined
  await Promise.all(
    abiertas.splice(0).map(async (base) => {
      base.close()
      await base.delete()
    }),
  )
})

async function baseConArchivo(conArchivo = true): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-acompanamiento-${contador}`)
  abiertas.push(base)
  if (conArchivo) await base.archivos.put({ id: ARCHIVO, huella: 'h', formato: 'musicxml', contenido: MUSICXML })
  return base
}

/** Deja pasar unos fotogramas: el bucle del acompañamiento lee el reloj en cada uno. */
async function fotogramas() {
  await new Promise((listo) => requestAnimationFrame(listo))
  await new Promise((listo) => requestAnimationFrame(listo))
}

/** El reloj que lee el acompañamiento en cada fotograma; el test lo cambia como lo haría la partida. */
function relojDePrueba() {
  const reloj: { actual: RelojJuego } = { actual: { pulso: null, avanza: false, velocidad: 1, fin: false } }
  return { reloj, leer: () => reloj.actual }
}

/** La tarjeta de inicio, que es donde se pinta el aviso de auriculares (V4-D23); sin ella, la partida está en marcha. */
const INICIO = <PantallaEmpezar texto="Antes" fase="inicio" alEmpezar={() => {}} />

function vista(base: BaseSolfa, archivo: string | undefined, leerReloj: () => RelojJuego, hijo?: ReactNode) {
  return (
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <Acompanamiento archivo={archivo} leerReloj={leerReloj}>
          {hijo}
        </Acompanamiento>
      </ProveedorBase>
    </I18nextProvider>
  )
}

function pintar(base: BaseSolfa, archivo: string | undefined, leerReloj: () => RelojJuego, hijo?: ReactNode) {
  return render(vista(base, archivo, leerReloj, hijo))
}

describe('Acompanamiento en la vista de juego (V4.8b2)', () => {
  it('carga el MusicXML de la obra con las preferencias guardadas; en el móvil la tira queda fuera de la vista y de los lectores', async () => {
    pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer)

    const partitura = await screen.findByTestId('partitura')
    expect(simulada.bytes).toBe(MUSICXML.byteLength)
    expect(simulada.sonido).toEqual({ volumenAcompanamiento: 70, sueneMiParte: false })
    // `invisible` (sin `lg:`) la quita de la vista, del teclado y de los lectores en el móvil, sin quitarle el ancho.
    const tira = partitura.closest('section')
    expect(tira?.getAttribute('aria-label')).toBe('Tira de partitura')
    expect(tira?.className).toMatch(/(^| )invisible( |$)/)
    expect(tira?.className).toContain('lg:visible')
    expect(partitura.closest('figure')?.getAttribute('data-acompanamiento')).toBe('preparando')
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('sigue el reloj: se prepara al abrir, suena desde el pulso de la pista al empezar y se para al terminar', async () => {
    const { reloj, leer } = relojDePrueba()
    pintar(await baseConArchivo(), ARCHIVO, leer)
    await screen.findByTestId('partitura')

    act(() => simulada.avisar('inactivo'))
    await waitFor(() => expect(simulada.ordenes).toEqual(['velocidad 1', 'alternar']))
    act(() => simulada.avisar('cargando'))
    await waitFor(() => expect(simulada.ordenes.at(-1)).toBe('parar'))
    act(() => simulada.avisar('parado'))
    expect(screen.getByTestId('partitura').closest('figure')?.getAttribute('data-acompanamiento')).toBe('parado')
    simulada.ordenes = []

    reloj.actual = { pulso: 0.5, avanza: true, velocidad: 0.8, fin: false }
    await waitFor(() => expect(simulada.ordenes).toEqual(['velocidad 0.8', 'irAPulso 0.5', 'alternar']))
    act(() => simulada.avisar('sonando'))
    simulada.ordenes = []

    reloj.actual = { pulso: 3, avanza: false, velocidad: 0.8, fin: true }
    await waitFor(() => expect(simulada.ordenes).toEqual(['parar']))
  })

  it('el panel «Sonido» cambia y guarda el volumen y «Que suene mi parte», y la partitura los recibe', async () => {
    const base = await baseConArchivo()
    pintar(base, ARCHIVO, relojDePrueba().leer)
    await screen.findByTestId('partitura')
    const panel = screen.getByRole('region', { name: 'Sonido' })

    fireEvent.change(screen.getByRole('slider', { name: 'Acompañamiento' }), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('switch', { name: /Que suene mi parte/ }))

    expect(panel.textContent).toContain('40 %')
    await waitFor(() => expect(simulada.sonido).toEqual({ volumenAcompanamiento: 40, sueneMiParte: true }))
    await waitFor(async () => expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 40, sueneMiParte: true }))
  })

  it('si el sonido falla, avisa y no ordena nada más (se toca en silencio)', async () => {
    const { reloj, leer } = relojDePrueba()
    pintar(await baseConArchivo(), ARCHIVO, leer)
    await screen.findByTestId('partitura')
    await waitFor(() => expect(simulada.ordenes).toEqual(['velocidad 1']))

    act(() => simulada.avisar('error'))
    expect(await screen.findByText(AVISO)).toBeTruthy()
    simulada.ordenes = []
    reloj.actual = { pulso: 1, avanza: true, velocidad: 1, fin: false }
    await fotogramas()
    expect(simulada.ordenes).toEqual([])
  })

  it('recomienda auriculares mientras el sonido no falla y no bloquea nada', async () => {
    pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer, INICIO)
    await screen.findByTestId('partitura')

    expect(screen.getByRole('status').textContent).toBe(AURICULARES)
    expect(screen.queryByText(AVISO)).toBeNull()
    act(() => simulada.avisar('parado'))
    expect(screen.getByText(AURICULARES)).toBeTruthy()
  })

  it('no recomienda auriculares si el sonido falla: solo avisa de que se toca sin acompañamiento', async () => {
    pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer)
    await screen.findByTestId('partitura')
    act(() => simulada.avisar('error'))
    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByText(AURICULARES)).toBeNull()
    cleanup()

    pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer)
    await screen.findByTestId('partitura')
    act(() => simulada.fallar())
    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByText(AURICULARES)).toBeNull()
  })

  it('sin MusicXML no recomienda auriculares (no hay sonido)', async () => {
    pintar(await baseConArchivo(false), ARCHIVO, relojDePrueba().leer)
    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByText(AURICULARES)).toBeNull()
  })

  it('tras un fallo de alphaTab (ya destruido) el reloj no le da más órdenes', async () => {
    const { reloj, leer } = relojDePrueba()
    pintar(await baseConArchivo(), ARCHIVO, leer)
    await screen.findByTestId('partitura')
    await waitFor(() => expect(simulada.ordenes).toEqual(['velocidad 1']))

    act(() => simulada.fallar())
    expect(await screen.findByText(AVISO)).toBeTruthy()
    simulada.ordenes = []
    reloj.actual = { pulso: 1, avanza: true, velocidad: 0.5, fin: false }
    await fotogramas()
    expect(simulada.ordenes).toEqual([])
  })

  it('al desmontar la vista el reloj no da más órdenes', async () => {
    const { reloj, leer } = relojDePrueba()
    const { unmount } = pintar(await baseConArchivo(), ARCHIVO, leer)
    await screen.findByTestId('partitura')
    await waitFor(() => expect(simulada.ordenes).toEqual(['velocidad 1']))

    unmount()
    simulada.ordenes = []
    reloj.actual = { pulso: 1, avanza: true, velocidad: 0.5, fin: false }
    await fotogramas()
    expect(simulada.ordenes).toEqual([])
  })

  it('si alphaTab no puede con la partitura, la quita y avisa', async () => {
    pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer)
    await screen.findByTestId('partitura')

    act(() => simulada.fallar())

    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
    // La tira avisa en su sitio (V4.9) y la partida sigue.
    expect(screen.getByText(AVISO_TIRA)).toBeTruthy()
  })

  it('sin el MusicXML guardado (o sin archivo en la obra) avisa y no crea el reproductor', async () => {
    pintar(await baseConArchivo(false), ARCHIVO, relojDePrueba().leer)
    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
    expect(screen.getByText(AVISO_TIRA)).toBeTruthy()
    cleanup()

    pintar(await baseConArchivo(), undefined, relojDePrueba().leer)
    expect(await screen.findByText(AVISO)).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
  })

  describe('«Aceptar» en los avisos (V4.11)', () => {
    it('aceptar el aviso de auriculares lo oculta y lo guarda para toda la sesión', async () => {
      pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer, INICIO)
      await screen.findByTestId('partitura')

      fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }))

      expect(screen.queryByText(AURICULARES)).toBeNull()
      expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull()
      expect(sessionStorage.getItem(CLAVE_AURICULARES)).toBe('1')
    })

    it('con la marca guardada (otra obra o recarga) no sale; si el sonido falla, el aviso de fallo sí', async () => {
      sessionStorage.setItem(CLAVE_AURICULARES, '1')
      pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer, INICIO)
      await screen.findByTestId('partitura')
      expect(screen.getByRole('button', { name: 'Empezar' })).toBeTruthy()
      expect(screen.queryByText(AURICULARES)).toBeNull()
      expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull()

      act(() => simulada.avisar('error'))
      expect(await screen.findByText(AVISO)).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Aceptar' })).toBeTruthy()
    })

    it('si sessionStorage lanza, el aviso sale y se puede aceptar', async () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('bloqueado')
      })
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('bloqueado')
      })
      pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer, INICIO)
      await screen.findByTestId('partitura')
      expect(screen.getByText(AURICULARES)).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }))

      expect(screen.queryByText(AURICULARES)).toBeNull()
    })

    it('el aviso de auriculares va dentro de la tarjeta de inicio y desaparece al empezar', async () => {
      const base = await baseConArchivo()
      const { leer } = relojDePrueba()
      const { rerender } = pintar(base, ARCHIVO, leer, INICIO)
      await screen.findByTestId('partitura')
      const aviso = screen.getByText(AURICULARES)
      expect(aviso.closest('div.absolute')?.contains(screen.getByRole('button', { name: 'Empezar' }))).toBe(true)

      rerender(vista(base, ARCHIVO, leer))
      expect(screen.queryByText(AURICULARES)).toBeNull()
      expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull()
    })

    it('el fallo antes de empezar va en la tarjeta de inicio; durante la partida, abajo a la izquierda', async () => {
      const base = await baseConArchivo()
      const { leer } = relojDePrueba()
      const { rerender } = pintar(base, ARCHIVO, leer, INICIO)
      await screen.findByTestId('partitura')
      act(() => simulada.avisar('error'))
      const enTarjeta = await screen.findByText(AVISO)
      expect(enTarjeta.closest('div.absolute')?.contains(screen.getByRole('button', { name: 'Empezar' }))).toBe(true)

      // Al empezar, sin aceptarlo, el aviso sigue a la vista, ya abajo a la izquierda.
      rerender(vista(base, ARCHIVO, leer))
      expect(screen.queryByRole('button', { name: 'Empezar' })).toBeNull()
      expect(screen.getByText(AVISO).closest('div')?.className).toContain('bottom-2')
    })

    it('un fallo con la partida ya en marcha sale abajo a la izquierda', async () => {
      pintar(await baseConArchivo(), ARCHIVO, relojDePrueba().leer)
      await screen.findByTestId('partitura')
      act(() => simulada.avisar('error'))
      expect((await screen.findByText(AVISO)).closest('div')?.className).toContain('bottom-2')
    })

    it('el aviso de fallo se oculta con «Aceptar» y no se guarda', async () => {
      pintar(await baseConArchivo(false), ARCHIVO, relojDePrueba().leer)
      expect(await screen.findByText(AVISO)).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }))

      expect(screen.queryByText(AVISO)).toBeNull()
      expect(sessionStorage.getItem(CLAVE_AURICULARES)).toBeNull()
    })
  })
})
