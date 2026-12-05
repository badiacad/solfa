import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

const OBRAS_GRADO_1 = 6
const ESPERA_DIBUJO_MS = 30_000
/** Descargar el SoundFont, decodificar sus muestras y arrancar el sintetizador. */
const ESPERA_SONIDO_MS = 30_000
const SONIDO = /\/sonido\/guitarra\.sf3$/

test.describe('repertorio (P10)', () => {
  test('lista las 6 obras de grado 1, sin candado, y cada una abre su ficha con la licencia', async ({ page }) => {
    await abrirApp(page, '/#/repertorio')

    await expect(page.getByRole('heading', { level: 1, name: 'Repertorio' })).toBeVisible()
    const obras = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: /Desde la lección/ }) })
    await expect(obras).toHaveCount(OBRAS_GRADO_1)
    await expect(page.getByRole('img', { name: 'Bloqueada' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Au clair de la lune/ })).toContainText('Desde la lección 5 · 4/4')

    await page.getByRole('link', { name: /Oda a la alegría/ }).click()

    await expect(page).toHaveURL(/#\/obra\/obra\.oda-a-la-alegria\.gtr$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeVisible()
    await expect(page.getByText('Licencia y origen')).toBeVisible()

    await page.getByRole('link', { name: 'Volver a Repertorio' }).click()

    await expect(page).toHaveURL(/#\/repertorio$/)
  })

  for (const tema of ['claro', 'oscuro'] as const) {
    test(`la ficha de una obra dibuja su partitura con alphaTab en tema ${tema}`, async ({ page }) => {
      await abrirApp(page, '/#/repertorio')
      await page.evaluate((valor) => document.documentElement.setAttribute('data-tema', valor), tema)

      await page.getByRole('link', { name: /Oda a la alegría/ }).click()

      await expect(page.locator('[data-dibujada="true"]')).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
      await expect(page.locator('[data-dibujada="true"] svg').first()).toBeVisible()
      await expect(page.getByText('Dibujando la partitura…')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Práctica' })).toHaveAttribute('href', '#/juego/obra.oda-a-la-alegria.gtr')
      await expect(page.getByRole('link', { name: 'Actuación' })).toHaveAttribute('href', '#/juego/obra.oda-a-la-alegria.gtr/actuacion')
    })
  }

  test('«Escuchar la obra» descarga el sonido solo al pulsarlo, arranca el reproductor y se puede pausar', async ({ page }) => {
    // No se comprueba el audio real: solo que el reproductor de alphaTab pasa a sonar y a pausa.
    const pedidasDelSonido: string[] = []
    page.on('request', (peticion) => {
      if (SONIDO.test(new URL(peticion.url()).pathname)) pedidasDelSonido.push(peticion.url())
    })
    await abrirApp(page, '/#/obra/obra.oda-a-la-alegria.gtr')
    await expect(page.locator('[data-dibujada="true"]')).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
    const sonido = page.getByRole('region', { name: 'Sonido' })
    await expect(sonido.getByRole('slider', { name: 'Acompañamiento' })).toHaveValue('70')
    await expect(sonido.getByRole('switch', { name: /Que suene mi parte/ })).not.toBeChecked()
    expect(pedidasDelSonido).toEqual([])

    // El WebKit de Playwright en Windows no trae Web Audio: ahí se comprueba el aviso y que la ficha sigue usable.
    if (!(await page.evaluate(() => 'AudioContext' in window))) {
      await sonido.getByRole('button', { name: 'Escuchar la obra' }).click()
      await expect(sonido.getByText('No se ha podido preparar el sonido. La partitura sigue disponible.')).toBeVisible()
      await expect(page.locator('[data-dibujada="true"] svg').first()).toBeVisible()
      await expect(page.getByRole('link', { name: 'Práctica' })).toBeVisible()
      expect(pedidasDelSonido).toEqual([])
      return
    }
    const descarga = page.waitForResponse((respuesta) => SONIDO.test(new URL(respuesta.url()).pathname))
    await sonido.getByRole('button', { name: 'Escuchar la obra' }).click()

    expect((await descarga).status()).toBe(200)
    await sonido.getByRole('button', { name: 'Pausar' }).click({ timeout: ESPERA_SONIDO_MS })
    await expect(sonido.getByRole('button', { name: 'Escuchar la obra' })).toBeEnabled()
    await expect(page.getByText('No se ha podido preparar el sonido')).toHaveCount(0)
  })

  test('un id de obra desconocido lleva a Repertorio', async ({ page }) => {
    await abrirApp(page, '/#/obra/obra.no-existe.gtr')

    await expect(page).toHaveURL(/#\/repertorio$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Repertorio' })).toBeVisible()
  })
})
