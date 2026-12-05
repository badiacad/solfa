// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import type { RelojJuego } from '../../juego/acompanamiento.ts'
import type { MarcaTira } from '../../juego/posicionTira.ts'
import { TiraPartitura, TiraSinPartitura } from './TiraPartitura.tsx'

// Partitura simulada (alphaTab no corre en jsdom): anota la disposición pedida y deja entregar las marcas, como al dibujar.
const simulada = vi.hoisted(() => ({
  disposicion: undefined as string | undefined,
  marcar: (_marcas: MarcaTira[]) => {},
}))
vi.mock('../../notation/Partitura.tsx', () => ({
  Partitura: ({ disposicion, alMarcar }: { disposicion?: string; alMarcar?: (marcas: MarcaTira[]) => void }) => {
    simulada.disposicion = disposicion
    simulada.marcar = (marcas) => alMarcar?.(marcas)
    return <div data-testid="partitura" />
  },
}))

const MARCAS: MarcaTira[] = [
  { inicio: 0, fin: 1, x: 100, izquierda: 90, ancho: 20 },
  { inicio: 1, fin: 2, x: 200, izquierda: 190, ancho: 20 },
  { inicio: 3, fin: 4, x: 400, izquierda: 390, ancho: 20 },
]
const ANTES: RelojJuego = { pulso: null, avanza: false, velocidad: 1, fin: false }

let idiomas: i18n
beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})
afterEach(cleanup)

function pintar() {
  const reloj = { actual: ANTES }
  render(
    <I18nextProvider i18n={idiomas}>
      <TiraPartitura musicXml={new ArrayBuffer(1)} leerReloj={() => reloj.actual} estado={undefined} />
    </I18nextProvider>,
  )
  act(() => simulada.marcar(MARCAS))
  const figura = screen.getByRole('img', { name: /Partitura y tablatura de tu parte/ })
  const resaltado = () => figura.querySelector<HTMLElement>('span[aria-hidden]')!
  return { reloj, figura, resaltado }
}

describe('TiraPartitura (V4.9)', () => {
  it('es una región «Tira de partitura» con una figura de etiqueta fija, y pide la disposición horizontal', () => {
    pintar()

    expect(screen.getByRole('region', { name: 'Tira de partitura', hidden: true })).toBeTruthy()
    expect(simulada.disposicion).toBe('horizontal')
  })

  it('antes de empezar muestra el principio sin resaltar nada', async () => {
    const { figura, resaltado } = pintar()

    await waitFor(() => expect(figura.dataset.nota).toBe(''))
    expect(resaltado().hidden).toBe(true)
  })

  it('sigue el reloj de la partida: resalta la nota del pulso actual, con su sitio', async () => {
    const { reloj, figura, resaltado } = pintar()

    reloj.actual = { pulso: 1.5, avanza: true, velocidad: 1, fin: false }
    await waitFor(() => expect(figura.dataset.nota).toBe('1'))
    expect(resaltado().hidden).toBe(false)
    expect(resaltado().style.left).toBe('190px')
    expect(resaltado().style.width).toBe('20px')

    reloj.actual = { pulso: 3, avanza: true, velocidad: 1, fin: false }
    await waitFor(() => expect(figura.dataset.nota).toBe('2'))
  })

  it('mientras la partida espera tu nota (no avanza) queda resaltada la esperada', async () => {
    const { reloj, figura } = pintar()

    reloj.actual = { pulso: 1, avanza: false, velocidad: 0.5, fin: false }
    await waitFor(() => expect(figura.dataset.nota).toBe('1'))
    await new Promise((listo) => requestAnimationFrame(listo))
    await new Promise((listo) => requestAnimationFrame(listo))
    expect(figura.dataset.nota).toBe('1')
  })

  it('en un silencio no resalta ninguna nota', async () => {
    const { reloj, figura, resaltado } = pintar()

    reloj.actual = { pulso: 2.5, avanza: true, velocidad: 1, fin: false }
    await waitFor(() => expect(figura.dataset.nota).toBe(''))
    expect(resaltado().hidden).toBe(true)
  })

  it('al terminar se queda donde acabó, sin volver al principio', async () => {
    const { reloj, figura } = pintar()
    reloj.actual = { pulso: 3.5, avanza: true, velocidad: 1, fin: false }
    await waitFor(() => expect(figura.dataset.nota).toBe('2'))

    reloj.actual = { pulso: null, avanza: false, velocidad: 1, fin: true }
    await new Promise((listo) => requestAnimationFrame(listo))
    await new Promise((listo) => requestAnimationFrame(listo))
    expect(figura.dataset.nota).toBe('2')
  })

  it('sin marcas aún (alphaTab no ha dibujado) no hace nada', async () => {
    const reloj = { actual: { pulso: 1, avanza: true, velocidad: 1, fin: false } }
    render(
      <I18nextProvider i18n={idiomas}>
        <TiraPartitura musicXml={new ArrayBuffer(1)} leerReloj={() => reloj.actual} estado="parado" />
      </I18nextProvider>,
    )
    await new Promise((listo) => requestAnimationFrame(listo))

    const figura = screen.getByRole('img', { name: /Partitura y tablatura de tu parte/ })
    expect(figura.dataset.nota).toBeUndefined()
    expect(figura.dataset.acompanamiento).toBe('parado')
  })
})

describe('TiraSinPartitura', () => {
  it('avisa brevemente de que no se ha podido dibujar la partitura, sin interrumpir al lector de pantalla', () => {
    render(
      <I18nextProvider i18n={idiomas}>
        <TiraSinPartitura />
      </I18nextProvider>,
    )

    expect(screen.getByText('No se ha podido dibujar la partitura. Puedes tocar igual.').getAttribute('role')).toBeNull()
  })
})
