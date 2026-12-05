import { expect, test, type Page } from '@playwright/test'
import { generarSenal } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Tira de partitura de la vista de juego (V4.9): solo en el PC y solo con obras; sigue el reloj de la partida y resalta
 * la nota que toca. El micrófono da igual (silencio): la tira sigue a la pista, no a lo que se toca.
 */
const ID_OBRA = 'obra.joy-to-the-world.gtr'
const ESPERA_DIBUJO_MS = 30_000
const SILENCIO_S = 8
const VIEWPORT_MOVIL = { width: 844, height: 390 }

test.use(microfonoSimulado('silencio', generarSenal({ duracionS: SILENCIO_S })))

const tira = (page: Page) => page.getByRole('region', { name: 'Tira de partitura' })
const figura = (page: Page) => tira(page).getByRole('img', { name: /Partitura y tablatura de tu parte/ })

test.describe('tira de partitura en el PC', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('al abrir una obra se dibuja la tira y, al empezar, el resaltado avanza con la partida', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}/actuacion`)
    await expect(tira(page)).toBeVisible()
    // Dibujada de verdad: alphaTab ha pintado la partitura (SVG) y solo hay una pista dibujada.
    await expect(tira(page).locator('[data-dibujada="true"] svg').first()).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
    const caja = await tira(page).boundingBox()
    expect(caja?.height).toBeGreaterThan(140)
    expect(caja?.height).toBeLessThan(160)
    await expect(figura(page)).toHaveAttribute('data-nota', '')

    await page.getByRole('button', { name: 'Empezar' }).click()
    // Tras los pulsos de preparación llega la 1.ª nota y el resaltado pasa a las siguientes.
    await expect(figura(page)).toHaveAttribute('data-nota', '0', { timeout: ESPERA_DIBUJO_MS })
    await expect(figura(page)).not.toHaveAttribute('data-nota', /^(0|)$/, { timeout: ESPERA_DIBUJO_MS })
    await expect(tira(page).locator('span[aria-hidden="true"]:not([hidden])')).toBeVisible()
  })

  test('también en la práctica', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}`)
    await expect(tira(page).locator('[data-dibujada="true"] svg').first()).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(figura(page)).toHaveAttribute('data-nota', '0', { timeout: ESPERA_DIBUJO_MS })
  })

  test('un ejercicio del temario no lleva tira', async ({ page }) => {
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
    await expect(tira(page)).toHaveCount(0)
  })
})

test.describe('en el móvil', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')
  test.use({ viewport: VIEWPORT_MOVIL })

  test('no hay tira, y el acompañamiento se prepara igual con la misma partitura', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}/actuacion`)
    await expect(page.getByRole('heading', { level: 1, name: 'Joy to the World' })).toBeVisible()
    await expect(tira(page)).toHaveCount(0)
    await expect(page.locator('section[aria-label="Tira de partitura"]')).toBeHidden()
    await expect(page.locator('[data-acompanamiento="parado"]')).toHaveCount(1, { timeout: ESPERA_DIBUJO_MS })
  })
})
