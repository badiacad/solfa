// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { useRepertorio } from './useRepertorio.ts'
import { FichaObra } from './FichaObra.tsx'
import { Repertorio } from './Repertorio.tsx'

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
async function baseConObra(conObra: boolean): Promise<BaseSolfa> {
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
  })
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
