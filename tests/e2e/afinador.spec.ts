import { expect, test } from '@playwright/test'
import { generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * El afinador con el micrófono simulado de Chromium, que reproduce en bucle un WAV: la cuerda 5 (La, 110 Hz)
 * generada 6 cents grave, como en la maqueta. Prueba de punta a punta la captura (AudioWorklet), el tono y la
 * pantalla. Solo en Chromium: WebKit y Firefox no tienen micrófono simulado con fichero.
 */
const LA_GRAVE = 45
const CENTS_GRAVE = -6
const DURACION_S = 1

const hz = hzDeMidi(LA_GRAVE) * 2 ** (CENTS_GRAVE / 1200)
// Las opciones de lanzamiento van fuera del describe (Playwright las exige así) y solo se aplican en Chromium.
test.use(microfonoSimulado('la-grave', generarSenal({ duracionS: DURACION_S, notas: [{ hz, inicioS: 0, duracionS: DURACION_S }] })))

test.describe('afinador', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('no pide el micrófono hasta pulsar el botón y lo suelta al salir', async ({ page }) => {
    // Cuenta las peticiones de micrófono y guarda sus pistas para ver si se paran.
    await page.addInitScript(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      const registro = { peticiones: 0, pistas: [] as MediaStreamTrack[] }
      Object.assign(window, { registroMicro: registro })
      navigator.mediaDevices.getUserMedia = async (restricciones) => {
        registro.peticiones += 1
        const flujo = await original(restricciones)
        registro.pistas.push(...flujo.getTracks())
        return flujo
      }
    })
    const registro = () =>
      page.evaluate(() => {
        const { peticiones, pistas } = (window as unknown as { registroMicro: { peticiones: number; pistas: MediaStreamTrack[] } }).registroMicro
        return { peticiones, estados: pistas.map((pista) => pista.readyState) }
      })
    await abrirApp(page, '/#/herramientas')

    await expect(page.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible()
    await expect(page.getByText('no se guarda ni se envía')).toBeVisible()
    expect((await registro()).peticiones).toBe(0)

    await page.getByRole('button', { name: 'Usar el micrófono' }).click()
    await expect(page.getByText(/A2 · cuerda 5/)).toBeVisible({ timeout: 10_000 })
    expect(await registro()).toEqual({ peticiones: 1, estados: ['live'] })

    await page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Temario' }).click()
    await expect.poll(async () => (await registro()).estados).toEqual(['ended'])
  })

  test('con la cuerda 5 sonando 6 cents grave, dice A2, cuerda 5 y un poco grave', async ({ page }) => {
    await abrirApp(page, '/#/herramientas')
    await page.getByRole('button', { name: 'Usar el micrófono' }).click()

    await expect(page.getByText(/A2 · cuerda 5 · 109,[0-9] Hz/)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/Un poco grave · −[4-8] cents/)).toBeVisible()
    await expect(page.getByText('Tensa la clavija poco a poco')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Cuerda 5, La/ })).toHaveAttribute('aria-current', 'true')
  })

  test('por cuerda compara con la elegida: con el La sonando, la 6.ª sale bastante aguda', async ({ page }) => {
    await abrirApp(page, '/#/herramientas')
    await page.getByRole('button', { name: 'Usar el micrófono' }).click()
    await page.getByRole('button', { name: /^Cuerda 6, Mi/ }).click()

    await expect(page.getByRole('radio', { name: 'Por cuerda' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByText(/Bastante aguda · \+49[0-9] cents/)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Afloja la clavija poco a poco')).toBeVisible()
  })

})
