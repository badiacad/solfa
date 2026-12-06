import { expect, test, type Page } from '@playwright/test'
import { generarSenal } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Acompañamiento de una obra en la vista de juego (V4.8b2). No se comprueba el audio real: solo el estado del
 * reproductor de alphaTab, que la vista deja en `data-acompanamiento`. El WebKit de Playwright en Windows no trae
 * Web Audio: allí se comprueba el aviso y que se puede tocar igual.
 */
const ID_OBRA = 'obra.joy-to-the-world.gtr'
const OTRA_OBRA = 'obra.oda-a-la-alegria.gtr'
/** El móvil más estrecho de los que se prueban (V4.11): horizontal, 740×360. */
const VIEWPORT_MOVIL = { width: 740, height: 360 }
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

const cajaDe = async (page: Page, nombre: string | RegExp, rol: 'button' | 'img') => {
  const caja = await page.getByRole(rol, { name: nombre }).boundingBox()
  if (!caja) throw new Error(`Sin caja: ${String(nombre)}`)
  return caja
}

const seCruzan = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test.describe('avisos en el móvil (740×360)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')
  test.use({ viewport: VIEWPORT_MOVIL })

  test('el aviso va dentro de la tarjeta de inicio, «Empezar» se pulsa con un clic normal y, ya en juego, nada cruza la pista', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}`)
    await expect(page.locator('[data-acompanamiento="parado"]')).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })
    const aviso = page.getByRole('status').filter({ hasText: AURICULARES })
    await expect(aviso).toBeVisible()
    const cajaAviso = await aviso.boundingBox()
    const cajaEmpezar = await cajaDe(page, 'Empezar', 'button')
    expect(cajaAviso && seCruzan(cajaAviso, cajaEmpezar)).toBe(false)
    // Dentro de la misma tarjeta que «Empezar»: la tarjeta que los contiene a los dos es una sola.
    await expect(page.locator('div.shadow-sm').filter({ has: aviso }).filter({ has: page.getByRole('button', { name: 'Empezar' }) })).toHaveCount(1)

    await page.getByRole('button', { name: 'Aceptar' }).click()
    await expect(page.getByText(AURICULARES)).toHaveCount(0)

    // Otra obra, en la misma sesión: el aviso no vuelve a salir.
    await page.goto(`/#/juego/${OTRA_OBRA}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeVisible()
    await expect(page.locator('[data-acompanamiento="parado"]')).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })
    await expect(page.getByText(AURICULARES)).toHaveCount(0)

    await page.getByRole('button', { name: 'Empezar' }).click()
    const teEspero = page.locator('footer').getByText(/^Te espero: /)
    await expect(teEspero).toBeVisible({ timeout: ESPERA_SONIDO_MS })
    const pista = await cajaDe(page, /^Pista con las notas/, 'img')
    const barra = await teEspero.boundingBox()
    expect(barra && seCruzan(barra, pista)).toBe(false)
  })

  test('sin aceptar, el aviso desaparece al empezar y ningún aviso cruza la pista', async ({ page }) => {
    await abrirApp(page, `/#/juego/${ID_OBRA}`)
    await expect(page.locator('[data-acompanamiento="parado"]')).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })
    await expect(page.getByText(AURICULARES)).toBeVisible()

    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('footer').getByText(/^Te espero: /)).toBeVisible({ timeout: ESPERA_SONIDO_MS })
    await expect(page.getByText(AURICULARES)).toHaveCount(0)
    const pista = await cajaDe(page, /^Pista con las notas/, 'img')
    for (const aviso of await page.getByRole('status').all()) {
      const caja = await aviso.boundingBox()
      expect(caja && seCruzan(caja, pista)).toBe(false)
    }
  })

  for (const modo of ['', '/actuacion']) {
    test(`la tarjeta de inicio con el aviso cabe entera en la zona de la pista (${modo ? 'actuación' : 'práctica'})`, async ({ page }) => {
      await abrirApp(page, `/#/juego/${ID_OBRA}${modo}`)
      await expect(page.locator('[data-acompanamiento="parado"]')).toHaveCount(1, { timeout: ESPERA_SONIDO_MS })
      await expect(page.getByText(AURICULARES)).toBeVisible()
      const empezar = page.getByRole('button', { name: 'Empezar' })
      const tarjeta = page.locator('div.shadow-sm').filter({ has: empezar })
      // La zona de la pista es el contenedor que ocupa la tarjeta de inicio (su padre absoluto) con su propio padre.
      const zona = tarjeta.locator('xpath=../..')
      const [cajaTarjeta, cajaZona, cajaEmpezar] = await Promise.all([tarjeta.boundingBox(), zona.boundingBox(), empezar.boundingBox()])
      if (!cajaTarjeta || !cajaZona || !cajaEmpezar) throw new Error('Sin caja de la tarjeta, la zona o «Empezar»')
      expect(cajaTarjeta.y).toBeGreaterThanOrEqual(cajaZona.y)
      expect(cajaTarjeta.y + cajaTarjeta.height).toBeLessThanOrEqual(cajaZona.y + cajaZona.height)
      expect(cajaEmpezar.y).toBeGreaterThanOrEqual(cajaTarjeta.y)
      expect(cajaEmpezar.y + cajaEmpezar.height).toBeLessThanOrEqual(cajaTarjeta.y + cajaTarjeta.height)
      // Sin desplazamiento interno: todo el texto está a la vista.
      expect(await tarjeta.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
      await expect(empezar).toBeInViewport({ ratio: 1 })
      // El área táctil de «Aceptar» no se encoge.
      const aceptar = await cajaDe(page, 'Aceptar', 'button')
      expect(aceptar.height).toBeGreaterThanOrEqual(44)
    })
  }
})
