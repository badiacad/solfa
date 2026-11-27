import { expect, test } from '@playwright/test'
import { generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Vista de juego en práctica (P7, R-PRAC-1) con el micrófono simulado de Chromium. El ejercicio 1 son 8 blancas
 * de Mi en la 1.ª cuerda; el WAV toca ese Mi dos veces por segundo, cada vez con su ataque, así que la pista recibe
 * la nota correcta una y otra vez hasta acabar.
 */
const MI_AGUDO = 64
const DURACION_S = 1
const ESPERA_FINAL_MS = 20_000
/** 8 blancas a 60 ppm más la preparación: unos 19 s de pista. */
const ESPERA_ACTUACION_MS = 30_000
const notas = [0, 0.5].map((inicioS) => ({ hz: hzDeMidi(MI_AGUDO), inicioS, duracionS: 0.5 }))

test.use(microfonoSimulado('mi-agudo', generarSenal({ duracionS: DURACION_S, notas })))

test.describe('vista de juego en práctica', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('de punta a punta: la pista espera cada Mi y acaba el ejercicio 1', async ({ page }) => {
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await expect(page.getByRole('img', { name: 'Pista con las notas del ejercicio sobre las cuerdas' })).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(1)

    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByText('Mi · cuerda 1 · traste 0')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Sin puntuación · compás 1 de 4')).toBeVisible()

    await expect(page.getByText('¡Hecho! Has tocado todas las notas.')).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await expect(page.getByText('Sin ningún fallo.')).toBeVisible()
    await page.getByRole('link', { name: 'Volver a la lección' }).click()
    await expect(page).toHaveURL(/#\/leccion\/gtr\.g1\.l01$/)
  })

  test('el tempo se cambia en pasos del 5 % y la pausa se alterna', async ({ page }) => {
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByText('Mi · cuerda 1 · traste 0')).toBeVisible({ timeout: 10_000 })

    await page.getByRole('button', { name: 'Bajar el tempo' }).click()
    await expect(page.getByText('♩ 57 · 95 %')).toBeVisible()
    await page.getByRole('button', { name: 'Pausa' }).click()
    await expect(page.getByRole('button', { name: 'Seguir' })).toBeVisible()
  })

  test('actuación de punta a punta: la pista no se para, se puntúa y, sin calibrar, el ritmo no cuenta', async ({ page }) => {
    test.setTimeout(ESPERA_ACTUACION_MS + 20_000)
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await page.getByRole('radio', { name: 'Actuación' }).click()
    await expect(page.getByText('♩ = 60 · 100 %')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Leyenda' })).toContainText('A tiempo')

    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByText('Sin calibrar: el ritmo no puntúa.')).toBeVisible({ timeout: 10_000 })

    await expect(page.getByText('100 puntos')).toBeVisible({ timeout: ESPERA_ACTUACION_MS })
    await expect(page.getByText('Notas 100 · el ritmo no ha puntuado (sin calibrar)')).toBeVisible()
    await expect(page.getByRole('img', { name: '3 estrellas de 3' })).toBeVisible()
  })

  test('en un móvil en vertical pide girarlo', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirApp(page, '/#/juego/gtr.g1.e01')

    await expect(page.getByText('Gira el móvil: la vista de juego se usa en horizontal.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeHidden()
  })
})
