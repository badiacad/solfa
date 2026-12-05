// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { guardarAjustes, leerAjustes } from '../../data/ajustes.ts'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import type { ControlSonido, EstadoSonido, PreferenciasSonido } from '../../notation/sonido.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { useRepertorio } from './useRepertorio.ts'
import { FichaObra } from './FichaObra.tsx'
import { Repertorio } from './Repertorio.tsx'

// Partitura simulada: alphaTab no corre en jsdom. Deja a la vista los bytes recibidos y avisa según `resultado`; al
// dibujar avisa de que se puede escuchar (como la real). Guarda las preferencias de sonido y su aviso de estado, y cuenta
// las veces que se pide sonar.
const partituraSimulada = vi.hoisted(() => ({
  resultado: 'dibuja' as 'dibuja' | 'falla' | 'espera',
  recibidos: [] as ArrayBuffer[],
  sonido: undefined as PreferenciasSonido | undefined,
  cambiarSonido: (_estado: EstadoSonido) => {},
  alternadas: 0,
}))
vi.mock('../../notation/Partitura.tsx', async () => {
  const { useEffect, useRef } = await import('react')
  interface Props {
    musicXml: ArrayBuffer
    alDibujar?: () => void
    alFallar?: (e: Error) => void
    sonido?: PreferenciasSonido
    alCambiarSonido?: (estado: EstadoSonido) => void
    alListo?: (control: ControlSonido) => void
  }
  return {
    Partitura: ({ musicXml, alDibujar, alFallar, sonido, alCambiarSonido, alListo }: Props) => {
      partituraSimulada.recibidos.push(musicXml)
      partituraSimulada.sonido = sonido
      partituraSimulada.cambiarSonido = (estado) => alCambiarSonido?.(estado)
      useEffect(() => {
        alListo?.({ alternar: () => (partituraSimulada.alternadas += 1), parar: () => {}, irAPulso: () => {}, velocidad: () => {} })
      }, [alListo])
      const avisada = useRef(false)
      useEffect(() => {
        if (partituraSimulada.resultado === 'dibuja') {
          alDibujar?.()
          if (!avisada.current) alCambiarSonido?.('inactivo')
          avisada.current = true
        }
        if (partituraSimulada.resultado === 'falla') alFallar?.(new Error('alphaTab'))
      }, [alDibujar, alFallar, alCambiarSonido])
      return <div data-testid="partitura" data-bytes={musicXml.byteLength} />
    },
  }
})

let idiomas: i18n
let idiomasCa: i18n
let idiomasEn: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
  idiomasCa = await iniciarIdiomas('ca')
  idiomasEn = await iniciarIdiomas('en')
})

afterEach(async () => {
  cleanup()
  partituraSimulada.resultado = 'dibuja'
  partituraSimulada.recibidos = []
  partituraSimulada.sonido = undefined
  partituraSimulada.alternadas = 0
  await Promise.all(
    abiertas.splice(0).map(async (base) => {
      base.close()
      await base.delete()
    }),
  )
})

const ID_OBRA = 'obra.oda-a-la-alegria.gtr'
const LICENCIA = 'Melodía de dominio público; arreglo de Solfa, GPL-3.0-or-later <b>no es html</b>'

/** Una obra de la lección 3, en 4/4 y con 2 estrellas; con `conObra` en falso, la base queda sin obras. */
async function baseConObra(conObra: boolean, conArchivo = true): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-repertorio-${contador}`)
  abiertas.push(base)
  if (!conObra) return base
  await base.lecciones.put({ id: 'gtr.g1.l03', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, orden: 3, claveTitulo: 'l03.titulo', objetivoEstrellas: 2, elementos: [] })
  await base.listasNotas.put({ id: ID_OBRA, tempo: [], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: [] })
  await base.elementos.put({
    id: ID_OBRA,
    paquete: 'gtr.g1',
    instrumento: 'gtr',
    grado: 1,
    tipo: 'obra',
    listaNotas: ID_OBRA,
    fuente: 'Beethoven, 1824',
    licencia: LICENCIA,
    leccionSugerida: 'gtr.g1.l03',
    archivoOriginal: conArchivo ? ID_OBRA : undefined,
  })
  if (conArchivo) await base.archivos.put({ id: ID_OBRA, huella: 'h', formato: 'musicxml', contenido: new TextEncoder().encode('<score-partwise/>').buffer as ArrayBuffer })
  await base.progresoElementos.put({ elemento: ID_OBRA, instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, cambiadoEn: '2026-12-04T10:00:00Z' })
  return base
}

function pintar(base: BaseSolfa, pantalla: React.ReactNode, idioma: i18n = idiomas) {
  return render(
    <I18nextProvider i18n={idioma}>
      <ProveedorBase base={base}>{pantalla}</ProveedorBase>
    </I18nextProvider>,
  )
}

/** Añade una obra de grado 1 con su lección (si se indica) y su compás; sin progreso. */
async function ponerObra(base: BaseSolfa, nombre: string, leccion?: number): Promise<string> {
  const id = `obra.${nombre}.gtr`
  await base.listasNotas.put({ id, tempo: [], compas: [{ pulso: 0, numerador: 3, denominador: 4 }], notas: [] })
  if (leccion !== undefined) {
    await base.lecciones.put({ id: `gtr.g1.l0${leccion}`, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, orden: leccion, claveTitulo: 'l.titulo', objetivoEstrellas: 2, elementos: [] })
  }
  await base.elementos.put({
    id,
    paquete: 'gtr.g1',
    instrumento: 'gtr',
    grado: 1,
    tipo: 'obra',
    listaNotas: id,
    leccionSugerida: leccion === undefined ? undefined : `gtr.g1.l0${leccion}`,
  })
  return id
}

describe('useRepertorio', () => {
  it('ordena por lección (5 después de 3), deja las obras sin lección al final y da 0 estrellas sin progreso', async () => {
    const base = await baseConObra(false)
    const idCinco = await ponerObra(base, 'cinco', 5)
    const idSin = await ponerObra(base, 'sin-leccion')
    const idTres = await ponerObra(base, 'tres', 3)
    await base.elementos.put({ id: 'gtr.g1.e01', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'x' })

    const { result } = renderHook(() => useRepertorio(), { wrapper: ({ children }) => <ProveedorBase base={base}>{children}</ProveedorBase> })

    await waitFor(() => expect(result.current).toHaveLength(3))
    expect(result.current?.map((o) => o.id)).toEqual([idTres, idCinco, idSin])
    expect(result.current?.map((o) => o.estrellas)).toEqual([0, 0, 0])
    expect(result.current?.map((o) => o.leccion)).toEqual([3, 5, undefined])
  })
})

describe('Repertorio (P10)', () => {
  it('lista la obra con autor, lección, compás y estrellas, sin candado, y enlaza a su ficha', async () => {
    pintar(await baseConObra(true), <Repertorio />)

    const enlace = await screen.findByRole('link', { name: /Oda a la alegría/ })
    expect(enlace.getAttribute('href')).toBe(`#/obra/${ID_OBRA}`)
    expect(enlace.textContent).toContain('Ludwig van Beethoven')
    expect(enlace.textContent).toContain('Desde la lección 3 · 4/4')
    expect(screen.getByRole('img', { name: '2 estrellas de 3' })).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'Bloqueada' })).toBeNull()
    expect(screen.getByText('Grado 2 · llega más adelante')).toBeTruthy()
  })

  it.each([
    [() => idiomasCa, 'Des de la lliçó 3 · 4/4', "Oda a l'alegria", 'Grau 2 · arriba més endavant'],
    [() => idiomasEn, 'From lesson 3 · 4/4', 'Ode to Joy', 'Grade 2 · coming later'],
  ])('se pinta en otro idioma (%#)', async (idioma, detalle, titulo, gradoSiguiente) => {
    pintar(await baseConObra(true), <Repertorio />, idioma())

    const enlace = await screen.findByRole('link', { name: new RegExp(titulo) })
    expect(enlace.textContent).toContain(detalle)
    expect(screen.getByText(gradoSiguiente)).toBeTruthy()
  })

  it('el grado actual es un enlace a Repertorio y el siguiente, solo texto', async () => {
    pintar(await baseConObra(true), <Repertorio />)

    const grado = await screen.findByRole('link', { name: 'Grado 1' })
    expect(grado.getAttribute('aria-current')).toBe('page')
    expect(grado.getAttribute('href')).toBe('#/repertorio')
    expect(screen.queryByRole('link', { name: /Grado 2/ })).toBeNull()
  })

  it('sin obras muestra el estado vacío', async () => {
    pintar(await baseConObra(false), <Repertorio />)

    expect(await screen.findByText('Aún no hay obras en el repertorio.')).toBeTruthy()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})

describe('FichaObra', () => {
  it('muestra la licencia y el origen como texto, no como HTML', async () => {
    const { container } = pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect(await screen.findByText('Licencia y origen')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeTruthy()
    expect(screen.getByText(/Beethoven, 1824/)).toBeTruthy()
    expect(container.textContent).toContain(LICENCIA)
    expect(container.querySelector('b')).toBeNull()
    expect(screen.getByRole('link', { name: 'Volver a Repertorio' }).getAttribute('href')).toBe('#/repertorio')
  })

  it('muestra el compás y las estrellas bajo el título', async () => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect((await screen.findByText('Desde la lección 3 · 4/4')).textContent).toBe('Desde la lección 3 · 4/4')
    expect(screen.getByRole('img', { name: '2 estrellas de 3' })).toBeTruthy()
  })

  it('lee el MusicXML de la obra de archivos y lo pasa a Partitura, con la silueta hasta que se dibuja', async () => {
    partituraSimulada.resultado = 'espera'
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect((await screen.findByTestId('partitura')).getAttribute('data-bytes')).toBe('17')
    expect(screen.getByText('Dibujando la partitura…')).toBeTruthy()
    expect(new Set(partituraSimulada.recibidos).size).toBe(1)
  })

  it('al dibujarse quita la silueta y deja la ficha usable', async () => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    await screen.findByTestId('partitura')
    await waitFor(() => expect(screen.queryByText('Dibujando la partitura…')).toBeNull())
    expect(screen.getByText('Licencia y origen')).toBeTruthy()
  })

  it('si alphaTab falla avisa y la ficha sigue usable', async () => {
    partituraSimulada.resultado = 'falla'
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect(await screen.findByText(/No se ha podido dibujar la partitura/)).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
    expect(screen.getByText('Licencia y origen')).toBeTruthy()
  })

  it('si la obra no tiene archivo avisa y no dibuja', async () => {
    pintar(await baseConObra(true, false), <FichaObra id={ID_OBRA} />)

    expect(await screen.findByText('Esta obra no tiene su partitura guardada en este dispositivo.')).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
    expect(screen.getByText('Licencia y origen')).toBeTruthy()
  })

  it('si leer el archivo falla avisa, no tira la app y la ficha sigue visible', async () => {
    const base = await baseConObra(true)
    vi.spyOn(base.archivos, 'get').mockRejectedValue(new Error('lectura'))
    pintar(base, <FichaObra id={ID_OBRA} />)

    expect(await screen.findByText(/No se ha podido dibujar la partitura/)).toBeTruthy()
    expect(screen.queryByTestId('partitura')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeTruthy()
    expect(screen.getByText('Licencia y origen')).toBeTruthy()
  })

  it('si cambian los datos sin cambiar la huella, Partitura sigue con el mismo buffer; si cambia la huella, recibe el nuevo', async () => {
    const base = await baseConObra(true)
    pintar(base, <FichaObra id={ID_OBRA} />)
    await screen.findByTestId('partitura')

    await base.archivos.put({ id: ID_OBRA, huella: 'h', formato: 'musicxml', contenido: new TextEncoder().encode('<score-partwise/>').buffer as ArrayBuffer })
    await base.elementos.update(ID_OBRA, { fuente: 'otra' })
    await screen.findByText(/otra/)
    expect(new Set(partituraSimulada.recibidos).size).toBe(1)

    await base.archivos.put({ id: ID_OBRA, huella: 'h2', formato: 'musicxml', contenido: new TextEncoder().encode('<score-partwise>x</score-partwise>').buffer as ArrayBuffer })
    await waitFor(() => expect(screen.getByTestId('partitura').getAttribute('data-bytes')).toBe('34'))
    expect(new Set(partituraSimulada.recibidos).size).toBe(2)
  })

  it('Práctica y Actuación son enlaces a la vista de juego de la obra, sin botones dentro del enlace', async () => {
    const { container } = pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect((await screen.findByRole('link', { name: 'Práctica' })).getAttribute('href')).toBe(`#/juego/${ID_OBRA}`)
    expect(screen.getByRole('link', { name: 'Actuación' }).getAttribute('href')).toBe(`#/juego/${ID_OBRA}/actuacion`)
    expect(container.querySelector('a button')).toBeNull()
    expect(screen.queryByText('Llega más adelante')).toBeNull()
  })

  it.each([
    [() => idiomasCa, 'Pràctica', 'Actuació'],
    [() => idiomasEn, 'Practice', 'Performance'],
  ])('los textos de la partitura se pintan en otro idioma (%#)', async (idioma, practica, actuacion) => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />, idioma())

    expect(await screen.findByRole('link', { name: practica })).toBeTruthy()
    expect(screen.getByRole('link', { name: actuacion })).toBeTruthy()
  })

  it('un id desconocido no pinta la ficha', async () => {
    window.location.hash = '#/obra/obra.no-existe.gtr'
    const { container } = pintar(await baseConObra(true), <FichaObra id="obra.no-existe.gtr" />)

    await vi.waitFor(() => expect(window.location.hash).toBe('#/repertorio'))
    expect(container.textContent).toBe('')
  })

  it('un elemento que no es una obra tampoco pinta la ficha', async () => {
    const base = await baseConObra(true)
    await base.elementos.put({ id: 'gtr.g1.e01', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'x' })
    window.location.hash = '#/obra/gtr.g1.e01'
    const { container } = pintar(base, <FichaObra id="gtr.g1.e01" />)

    await vi.waitFor(() => expect(window.location.hash).toBe('#/repertorio'))
    expect(container.textContent).toBe('')
  })

  it('una obra desconocida lleva a Repertorio', async () => {
    window.location.hash = '#/obra/obra.no-existe.gtr'
    pintar(await baseConObra(true), <FichaObra id="obra.no-existe.gtr" />)

    await vi.waitFor(() => expect(window.location.hash).toBe('#/repertorio'))
  })
})

describe('FichaObra · sonido', () => {
  const botonEscuchar = () => screen.findByRole('button', { name: 'Escuchar la obra' })

  it('trae el acompañamiento al 70 % y tu parte callada, y se lo pasa a la partitura', async () => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    const sonido = await screen.findByRole('region', { name: 'Sonido' })
    await screen.findByTestId('partitura')
    expect((screen.getByRole('slider', { name: 'Acompañamiento' }) as HTMLInputElement).value).toBe('70')
    expect(sonido.textContent).toContain('70 %')
    expect((screen.getByRole('switch', { name: /Que suene mi parte/ }) as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText('Apágalo para tocarla tú')).toBeTruthy()
    expect(partituraSimulada.sonido).toEqual({ volumenAcompanamiento: 70, sueneMiParte: false })
  })

  it('«Escuchar la obra» espera a que la partitura esté dibujada', async () => {
    partituraSimulada.resultado = 'espera'
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)

    expect((await botonEscuchar()).hasAttribute('disabled')).toBe(true)
  })

  it.each([
    ['falla', () => baseConObra(true)],
    ['falta el archivo', () => baseConObra(true, false)],
  ])('si la partitura no está (%s) no se puede escuchar, pero el resto de controles sigue', async (caso, crear) => {
    if (caso === 'falla') partituraSimulada.resultado = 'falla'
    pintar(await crear(), <FichaObra id={ID_OBRA} />)

    await waitFor(() => expect(screen.queryByTestId('partitura')).toBeNull())
    expect((await botonEscuchar()).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('slider', { name: 'Acompañamiento' }).hasAttribute('disabled')).toBe(false)
  })

  it('pide sonar a la partitura y sigue su estado: preparando, pausar y volver a escuchar', async () => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)
    const boton = await botonEscuchar()
    await waitFor(() => expect(boton.hasAttribute('disabled')).toBe(false))

    fireEvent.click(boton)
    expect(partituraSimulada.alternadas).toBe(1)

    act(() => partituraSimulada.cambiarSonido('cargando'))
    expect(screen.getByRole('button', { name: 'Preparando el sonido…' }).hasAttribute('disabled')).toBe(true)
    act(() => partituraSimulada.cambiarSonido('sonando'))
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(partituraSimulada.alternadas).toBe(2)
    act(() => partituraSimulada.cambiarSonido('parado'))
    expect(await botonEscuchar()).toBeTruthy()
  })

  it('si el sonido falla avisa y la partitura y la ficha siguen', async () => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />)
    // Primero llega el aviso de que se puede escuchar (tras dibujar); el error, después.
    await waitFor(async () => expect((await botonEscuchar()).hasAttribute('disabled')).toBe(false))

    act(() => partituraSimulada.cambiarSonido('error'))

    expect(screen.getByText('No se ha podido preparar el sonido. La partitura sigue disponible.')).toBeTruthy()
    expect((await botonEscuchar()).hasAttribute('disabled')).toBe(true)
    expect(screen.getByTestId('partitura')).toBeTruthy()
    expect(screen.getByText('Licencia y origen')).toBeTruthy()
  })

  it('guarda el volumen y «que suene mi parte» en los ajustes y los aplica al momento', async () => {
    const base = await baseConObra(true)
    pintar(base, <FichaObra id={ID_OBRA} />)
    await screen.findByTestId('partitura')

    fireEvent.change(await screen.findByRole('slider', { name: 'Acompañamiento' }), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('switch', { name: /Que suene mi parte/ }))

    expect(partituraSimulada.sonido).toEqual({ volumenAcompanamiento: 30, sueneMiParte: true })
    expect(screen.getByRole('region', { name: 'Sonido' }).textContent).toContain('30 %')
    await waitFor(async () => expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 30, sueneMiParte: true }))
  })

  it('usa las preferencias guardadas', async () => {
    const base = await baseConObra(true)
    await guardarAjustes(base, { volumenAcompanamiento: 0, sueneMiParte: true })
    pintar(base, <FichaObra id={ID_OBRA} />)

    await screen.findByTestId('partitura')
    await waitFor(() => expect((screen.getByRole('slider', { name: 'Acompañamiento' }) as HTMLInputElement).value).toBe('0'))
    expect((screen.getByRole('switch', { name: /Que suene mi parte/ }) as HTMLInputElement).checked).toBe(true)
    expect(partituraSimulada.sonido).toEqual({ volumenAcompanamiento: 0, sueneMiParte: true })
  })

  it.each([
    [() => idiomasCa, 'So', 'Acompanyament', "Escoltar l'obra"],
    [() => idiomasEn, 'Sound', 'Accompaniment', 'Listen to the piece'],
  ])('los controles de sonido se pintan en otro idioma (%#)', async (idioma, titulo, acompanamiento, escuchar) => {
    pintar(await baseConObra(true), <FichaObra id={ID_OBRA} />, idioma())

    expect(await screen.findByRole('region', { name: titulo })).toBeTruthy()
    expect(screen.getByRole('slider', { name: acompanamiento })).toBeTruthy()
    expect(screen.getByRole('button', { name: escuchar })).toBeTruthy()
  })
})
