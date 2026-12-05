import { expect, test } from '@playwright/test'
import { generarSenal } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Acompañamiento de una obra en la vista de juego (V4.8b2). No se comprueba el audio real: solo el estado del
 * reproductor de alphaTab, que la vista deja en `data-acompanamiento`. El WebKit de Playwright en Windows no trae
 * Web Audio: allí se comprueba el aviso y que se puede tocar igual.
 */
const ID_OBRA = 'obra.joy-to-the-world.gtr'
const TITULO = 'Joy to the World'
/** Descargar el SoundFont, decodificar sus muestras y arrancar el sintetizador. */
const ESPERA_SONIDO_MS = 30_000
const AURICULARES = 'Mejor con auriculares: si el acompañamiento suena por el altavoz, el micrófono puede oírlo.'
const AVISO = 'No se ha podido preparar el acompañamiento. Puedes tocar igual, sin él.'
/** Silencio: el acompañamiento sigue a la pista, no a lo que oye el micrófono. */
const SILENCIO_S = 5

test.use(microfonoSimulado('silencio', generarSenal({ duracionS: SILENCIO_S })))

const acompanamiento = (estado: string) => `[data-acompanamiento="${estado}"]`

test.describe('acompañamiento en la vista de juego', () => {
  test('al abrir una obra se prepara callado, con el panel «Sonido»; sin Web Audio, avisa y se toca igual', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}/actuacion`)
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible()
    const panel = page.getByRole('region', { name: 'Sonido' })
    await expect(panel.getByRole('slider', { name: 'Acompañamiento' })).toHaveValue('70')
    await expect(panel.getByRole('switch', { name: /Que suene mi parte/ })).not.toBeChecked()

    if (!(await page.evaluate(() => 'AudioContext' in window))) {
      await expect(page.getByText(AVISO)).toBeVisible({ timeout: ESPERA_SONIDO_MS })
      await expect(page.getByRole('button', { name: 'Empezar' })).toBeEnabled()
      return
    }
    // Listo y parado: antes de empezar la partida no suena nada.
    await expect(page.locator(acompanamiento('parado'))).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })
    await expect(page.getByText(AVISO)).toHaveCount(0)
    // V4-D16: aviso breve de auriculares, que no impide empezar.
    await expect(page.getByText(AURICULARES)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeEnabled()
  })

  test('arranca con la partida y se para al salir', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')
    await abrirApp(page, `/#/juego/${ID_OBRA}/actuacion`)
    await expect(page.locator(acompanamiento('parado'))).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })

    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator(acompanamiento('sonando'))).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })

    await page.getByRole('link', { name: 'Salir del ejercicio' }).click()
    await expect(page).toHaveURL(new RegExp(`#/obra/${ID_OBRA.replaceAll('.', '\\.')}$`))
    await expect(page.locator('[data-acompanamiento]')).toHaveCount(0)
  })
})
