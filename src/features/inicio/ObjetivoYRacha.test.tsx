// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { minutosDe, sumarMinutos } from '../../data/estadisticas.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { Inicio, ObjetivoYRacha } from './Inicio.tsx'

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  await Promise.all(abiertas.splice(0).map(async (base) => {
    base.close()
    await base.delete()
  }))
})

const HOY = '2026-12-03'
const AYER = '2026-12-02'
const reloj = () => new Date(2026, 11, 3, 10, 0)

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-inicio-${contador}`)
  abiertas.push(base)
  return base
}

function pintar(base: BaseSolfa, objetivo = 15, relojUsado: (() => Date) | undefined = reloj) {
  return render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <ObjetivoYRacha objetivo={objetivo} reloj={relojUsado} />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

describe('ObjetivoYRacha (P4, R-STAT-2)', () => {
  it('14,9 minutos se muestran como «14 de 15 min» y la racha de ese día no cuenta', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 14.9 })
    pintar(base)

    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('14 de 15 min')
    expect(screen.getByRole('progressbar', { name: 'Objetivo de hoy' }).getAttribute('aria-valuenow')).toBe('99')
    expect(screen.getByText('días').parentElement?.textContent).toBe('0 días')
  })

  it('una racha de 1 día va en singular', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 15 })
    pintar(base)

    expect((await screen.findByText('día')).parentElement?.textContent).toBe('1 día')
  })

  it('una racha de 2 días va en plural', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 10 })
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'b', minutos: 5 })
    await base.estadisticasDia.put({ fecha: AYER, dispositivo: 'a', minutos: 20 })
    pintar(base)

    expect((await screen.findByText('días')).parentElement?.textContent).toBe('2 días')
  })

  it('se actualiza al sumar minutos', async () => {
    const base = baseDePrueba()
    pintar(base)
    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('0 de 15 min')

    await act(async () => {
      await sumarMinutos(base, HOY, 'a', 15)
    })

    await waitFor(() => expect(screen.getByText('de 15 min').parentElement?.textContent).toBe('15 de 15 min'))
    expect(screen.getByText('día').parentElement?.textContent).toBe('1 día')
  })

  it('sin pasar reloj no hay bucle de render: la lectura se hace un número acotado de veces', async () => {
    const base = baseDePrueba()
    const lectura = vi.spyOn(base.estadisticasDia, 'toArray')
    pintar(base, 15, undefined)

    await screen.findByText('de 15 min')
    await new Promise((resolver) => setTimeout(resolver, 200))
    expect(lectura.mock.calls.length).toBeLessThanOrEqual(3)
  })

  it('una fila NaN junto a una válida da el total de la válida', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: Number.NaN })
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'b', minutos: 15 })
    pintar(base)

    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('15 de 15 min')
  })

  it('90 intentos de 10 segundos cumplen un objetivo de 15: «15 de 15 min» y racha 1', async () => {
    const base = baseDePrueba()
    for (let i = 0; i < 90; i += 1) await sumarMinutos(base, HOY, 'a', minutosDe(10_000))
    pintar(base)

    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('15 de 15 min')
    expect(screen.getByText('día').parentElement?.textContent).toBe('1 día')
  })

  it('al pasar la medianoche cambia el día mostrado (temporizador)', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 10 })
    // El reloj es fijo y el temporizador real se reprograma solo mientras no cambie el día,
    // así que el cambio no depende de cuánto tarde IndexedDB en pintar la fila.
    let ahora = new Date(2026, 11, 3, 23, 59, 59, 800)
    pintar(base, 15, () => ahora)
    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('10 de 15 min')

    ahora = new Date(2026, 11, 4, 0, 0, 0, 100)
    await waitFor(() => expect(screen.getByText('de 15 min').parentElement?.textContent).toBe('0 de 15 min'))
  })

  it('al cambiar el reloj en un nuevo render cambia el día mostrado', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 10 })
    const { rerender } = pintar(base)
    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('10 de 15 min')

    rerender(
      <I18nextProvider i18n={idiomas}>
        <ProveedorBase base={base}>
          <ObjetivoYRacha objetivo={15} reloj={() => new Date(2026, 11, 4, 9, 0)} />
        </ProveedorBase>
      </I18nextProvider>,
    )
    await waitFor(() => expect(screen.getByText('de 15 min').parentElement?.textContent).toBe('0 de 15 min'))
  })

  it('al volver a la app (visibilitychange) se recalcula el día', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: HOY, dispositivo: 'a', minutos: 10 })
    let ahora = new Date(2026, 11, 3, 10, 0)
    pintar(base, 15, () => ahora)
    expect((await screen.findByText('de 15 min')).parentElement?.textContent).toBe('10 de 15 min')

    ahora = new Date(2026, 11, 4, 9, 0)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(screen.getByText('de 15 min').parentElement?.textContent).toBe('0 de 15 min'))
  })

  it('Inicio con rerenders del padre no relee las estadísticas sin límite', async () => {
    const base = baseDePrueba()
    const lectura = vi.spyOn(base.estadisticasDia, 'toArray')
    const ahora = new Date(2026, 11, 3, 10, 0)
    const arbol = (
      <I18nextProvider i18n={idiomas}>
        <ProveedorBase base={base}>
          <Inicio ahora={ahora} />
        </ProveedorBase>
      </I18nextProvider>
    )
    const { rerender } = render(arbol)
    await screen.findByText('de 15 min')
    for (let i = 0; i < 5; i += 1) rerender(arbol)
    await new Promise((resolver) => setTimeout(resolver, 200))
    expect(lectura.mock.calls.length).toBeLessThanOrEqual(3)
  })
})
