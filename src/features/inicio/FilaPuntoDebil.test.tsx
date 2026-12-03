// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, render, screen } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { idDispositivo } from '../../data/dispositivo.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { FilaPuntoDebil } from './Inicio.tsx'

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  await idiomas.changeLanguage('es')
  await Promise.all(abiertas.splice(0).map(async (base) => {
    base.close()
    await base.delete()
  }))
})

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-punto-debil-${contador}`)
  abiertas.push(base)
  return base
}

function pintar(base: BaseSolfa) {
  return render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <FilaPuntoDebil />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

const ULTIMA_VEZ = '2026-12-03T10:00:00.000Z'

describe('FilaPuntoDebil (R-STAT-3)', () => {
  it('muestra el principal con su nota, cuerda y frase, sin enlace', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.bulkPut([
      { id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 4, ultimaVez: ULTIMA_VEZ },
      { id: 'gtr.ritmo.c2t0', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c2t0', veces: 3, ultimaVez: ULTIMA_VEZ },
    ])
    pintar(base)

    expect(await screen.findByText('Punto débil: Fa, cuerda 1')).toBeTruthy()
    expect(screen.getByText('Sueles tocar otra nota')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('elige el principal entre los propios y los de otros dispositivos del instrumento', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.put({ id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 2, ultimaVez: ULTIMA_VEZ })
    await base.puntosDebilesOtros.bulkPut([
      { dispositivo: 'otro', id: 'gtr.ritmo.c2t0', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c2t0', veces: 5, ultimaVez: ULTIMA_VEZ },
      { dispositivo: 'otro', id: 'baj.nota.c1t1', instrumento: 'baj', tipo: 'nota', elemento: 'c1t1', veces: 9, ultimaVez: ULTIMA_VEZ },
    ])
    pintar(base)

    expect(await screen.findByText('Punto débil: Si, cuerda 2')).toBeTruthy()
    expect(screen.getByText('Se te va el ritmo')).toBeTruthy()
  })

  it('gana el propio con más veces que los de otros dispositivos', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.put({ id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 6, ultimaVez: ULTIMA_VEZ })
    await base.puntosDebilesOtros.put({ dispositivo: 'otro', id: 'gtr.ritmo.c2t0', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c2t0', veces: 5, ultimaVez: ULTIMA_VEZ })
    pintar(base)

    expect(await screen.findByText('Punto débil: Fa, cuerda 1')).toBeTruthy()
  })

  it('con las mismas veces gana el de otro dispositivo si su última vez es más reciente', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.put({ id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 4, ultimaVez: ULTIMA_VEZ })
    await base.puntosDebilesOtros.put({ dispositivo: 'otro', id: 'gtr.ritmo.c2t0', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c2t0', veces: 4, ultimaVez: '2026-12-03T11:00:00.000Z' })
    pintar(base)

    expect(await screen.findByText('Punto débil: Si, cuerda 2')).toBeTruthy()
  })

  it('ignora las filas del propio dispositivo en puntosDebilesOtros', async () => {
    const base = baseDePrueba()
    const propio = await idDispositivo(base)
    await base.puntosDebiles.put({ id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 2, ultimaVez: ULTIMA_VEZ })
    await base.puntosDebilesOtros.put({ dispositivo: propio, id: 'gtr.ritmo.c2t0', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c2t0', veces: 9, ultimaVez: ULTIMA_VEZ })
    pintar(base)

    expect(await screen.findByText('Punto débil: Fa, cuerda 1')).toBeTruthy()
  })

  it('si falla la lectura de otros dispositivos, se registra y sigue el punto propio', async () => {
    const base = baseDePrueba()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await base.puntosDebiles.put({ id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 2, ultimaVez: ULTIMA_VEZ })
    vi.spyOn(base.puntosDebilesOtros, 'where').mockImplementation(() => {
      throw new Error('fallo')
    })
    pintar(base)

    expect(await screen.findByText('Punto débil: Fa, cuerda 1')).toBeTruthy()
    expect(error).toHaveBeenCalledWith('No se han podido leer los puntos débiles de otros dispositivos', expect.any(Error))
  })

  it('traduce el nombre de la nota y la frase al inglés', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.put({ id: 'gtr.ritmo.c1t1', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c1t1', veces: 3, ultimaVez: ULTIMA_VEZ })
    await idiomas.changeLanguage('en')
    pintar(base)

    expect(await screen.findByText('Weak spot: F, string 1')).toBeTruthy()
    expect(screen.getByText('Your rhythm slips')).toBeTruthy()
  })

  it('no muestra nada sin puntos débiles ni con los de otro instrumento', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.put({ id: 'baj.nota.c1t1', instrumento: 'baj', tipo: 'nota', elemento: 'c1t1', veces: 5, ultimaVez: ULTIMA_VEZ })
    const lecturaResuelta = vi.fn()
    const donde = base.puntosDebiles.where.bind(base.puntosDebiles)
    vi.spyOn(base.puntosDebiles, 'where').mockImplementation(((indice: string) => {
      return {
        equals: (valor: string) => {
          const coleccion = donde(indice).equals(valor)
          const leer = coleccion.toArray.bind(coleccion)
          coleccion.toArray = (async () => {
            const filas = await leer()
            lecturaResuelta()
            return filas
          }) as never
          return coleccion
        },
      }
    }) as never)
    const { container } = pintar(base)
    await vi.waitFor(() => expect(lecturaResuelta).toHaveBeenCalled())
    await act(async () => {})

    expect(container.textContent).toBe('')
  })

  it('si la lectura falla, se registra y no se muestra', async () => {
    const base = baseDePrueba()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(base.puntosDebiles, 'where').mockImplementation(() => {
      throw new Error('fallo')
    })
    const { container } = pintar(base)
    await vi.waitFor(() => expect(error).toHaveBeenCalled())

    expect(container.textContent).toBe('')
  })
})
