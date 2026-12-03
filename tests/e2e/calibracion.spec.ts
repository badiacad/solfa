import { expect, test, type Page } from '@playwright/test'
import { generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Prueba de sonido y calibración (P2, S11.1) con el micrófono simulado de Chromium. El WAV dura 2 s y se repite:
 * un golpe cada 0,5 s (el pulso de la calibración, 120 ppm) y la cuerda 5 al aire sonando debajo. Como el bucle va
 * al mismo pulso que los clics, cada golpe llega siempre con el mismo retardo: la calibración sale válida.
 */
const LA_AL_AIRE = 45
const PULSO_S = 0.5
const DURACION_S = 2
const golpes = Array.from({ length: DURACION_S / PULSO_S }, (_, i) => i * PULSO_S)
const notas = [0, 1].map((inicioS) => ({ hz: hzDeMidi(LA_AL_AIRE), inicioS, duracionS: 1 }))

test.use(microfonoSimulado('golpes-y-la', generarSenal({ duracionS: DURACION_S, notas, palmadas: golpes.map((inicioS) => ({ inicioS })) })))

/** Calibraciones guardadas en IndexedDB (tabla `calibraciones`). */
function calibracionesGuardadas(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolver, fallar) => {
        const apertura = indexedDB.open('solfa')
        apertura.onerror = () => fallar(apertura.error)
        apertura.onsuccess = () => {
          const cuenta = apertura.result.transaction('calibraciones').objectStore('calibraciones').count()
          cuenta.onsuccess = () => resolver(cuenta.result)
        }
      }),
  )
}

test.describe('prueba de sonido y calibración', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('llega tras el primer uso, no pide el micrófono sin pulsar y se puede dejar para luego', async ({ page }) => {
    await page.addInitScript(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      Object.assign(window, { peticionesMicro: 0 })
      navigator.mediaDevices.getUserMedia = (restricciones) => {
        Object.assign(window, { peticionesMicro: (window as unknown as { peticionesMicro: number }).peticionesMicro + 1 })
        return original(restricciones)
      }
    })
    await page.goto('/')
    for (let paso = 0; paso < 3; paso += 1) await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page).toHaveURL(/#\/calibracion$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustemos el oído de Solfa' })).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { peticionesMicro: number }).peticionesMicro)).toBe(0)

    await page.getByRole('link', { name: 'Ahora no' }).click()
    await expect(page).toHaveURL(/#\/inicio$/)
  })

  test('de punta a punta: oye la cuerda 5, mide el retardo y lo guarda', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')
    await page.getByRole('link', { name: 'Calibrar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustemos el oído de Solfa' })).toBeVisible()
    await page.getByRole('button', { name: 'Usar el micrófono' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Prueba de sonido' })).toBeVisible()
    await expect(page.getByLabel('Cuerda 5, La: se oye')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Seguir: medir el retardo' }).click()

    await expect(page.getByText('Toca la cuerda Mi aguda al aire justo con cada clic')).toBeVisible()
    await expect(page.getByText(/Listo: tu equipo tarda \d+ ms/)).toBeVisible({ timeout: 15_000 })
    expect(await calibracionesGuardadas(page)).toBe(1)

    // Repetir vuelve a abrir el micrófono y sustituye la calibración guardada.
    await page.getByRole('button', { name: 'Empezar de nuevo' }).click()
    await expect(page.getByText('Toca la cuerda Mi aguda al aire justo con cada clic')).toBeVisible()
    await expect(page.getByText(/Listo: tu equipo tarda \d+ ms/)).toBeVisible({ timeout: 15_000 })
    expect(await calibracionesGuardadas(page)).toBe(1)

    await page.getByRole('link', { name: 'Terminar' }).click()
    await expect(page).toHaveURL(/#\/inicio$/)
  })
})
