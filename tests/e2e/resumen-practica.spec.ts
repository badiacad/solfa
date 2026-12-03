import { expect, test } from '@playwright/test'
import { generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Resumen de práctica con fallos (P8, R-PRAC-4). El WAV toca Fa y luego Mi cada segundo: el ejercicio 1 espera Mi,
 * así que casi cada nota se falla una vez con Fa antes de acertarla.
 */
const MI_AGUDO = 64
const FA = 65
const DURACION_S = 1
const ESPERA_FINAL_MS = 30_000
const notas = [
  { hz: hzDeMidi(FA), inicioS: 0, duracionS: 0.5 },
  { hz: hzDeMidi(MI_AGUDO), inicioS: 0.5, duracionS: 0.5 },
]

test.use(microfonoSimulado('fa-mi', generarSenal({ duracionS: DURACION_S, notas })))

test.describe('resumen de práctica', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('con muchos fallos sugiere bajar el tempo y señala los compases y el error que se repite', async ({ page }) => {
    test.setTimeout(ESPERA_FINAL_MS + 20_000)
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Práctica terminada' })).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await expect(page.getByText('Baja al 90 %')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Dónde más fallaste' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Compás' })).toHaveCount(3)
    await expect(page.getByText('Tocas Fa cuando toca Mi (traste 1 en vez de 0)')).toBeVisible()

    await page.getByRole('button', { name: 'Practicar al 90 %' }).click()
    await expect(page.getByText('♩ 54 · 90 %')).toBeVisible()
  })
})
