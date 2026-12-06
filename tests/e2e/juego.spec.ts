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
    await expect(page.getByText('Mi · cuerda 1 · traste 0').filter({ visible: true })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Sin puntuación · compás 1 de 4')).toBeVisible()

    // P8: el resumen de práctica sustituye a la vista de juego, con el intento ya guardado.
    await expect(page.getByRole('heading', { level: 1, name: 'Práctica terminada' })).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await expect(page.getByText('Sigue al 100 %')).toBeVisible()
    await expect(page.getByText('No has fallado ninguna nota de 8: este tempo te va bien.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Dónde más fallaste' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Pasar a actuación' }).click()
    await expect(page.getByRole('radio', { name: 'Actuación' })).toBeChecked()
    await page.getByRole('link', { name: 'Salir del ejercicio' }).click()
    await expect(page).toHaveURL(/#\/leccion\/gtr\.g1\.l01$/)
  })

  test('tras practicar más despacio sin fallos sugiere subir el tempo y deja practicar a ese tempo', async ({ page }) => {
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByText('Mi · cuerda 1 · traste 0').filter({ visible: true })).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Bajar el tempo' }).click()
    await page.getByRole('button', { name: 'Bajar el tempo' }).click()
    await expect(page.getByText('♩ 54 · 90 %')).toBeVisible()

    await expect(page.getByText('Sube al 95 %')).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await page.getByRole('button', { name: 'Practicar al 95 %' }).click()
    await expect(page.getByText('♩ 57 · 95 %')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test('el tempo se cambia en pasos del 5 % y la pausa se alterna', async ({ page }) => {
    await abrirApp(page, '/#/juego/gtr.g1.e01')
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByText('Mi · cuerda 1 · traste 0').filter({ visible: true })).toBeVisible({ timeout: 10_000 })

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

    // P8: la pantalla de resultado sustituye a la vista de juego, con el intento ya guardado.
    await expect(page.getByRole('heading', { level: 1, name: 'Puntuación 100' })).toBeVisible({ timeout: ESPERA_ACTUACION_MS })
    await expect(page.getByRole('img', { name: '3 estrellas de 3' })).toBeVisible()
    await expect(page.getByText('El ritmo no ha puntuado: falta calibrar.')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Recuento de notas' })).toHaveText('✓8 aciertos')
    await expect(page.getByText('Objetivo ★★ conseguido en este ejercicio')).toBeVisible()

    await page.getByRole('link', { name: 'Siguiente: ejercicio 2' }).click()
    await expect(page).toHaveURL(/#\/juego\/gtr\.g1\.e02\/actuacion$/)
    await expect(page.getByRole('radio', { name: 'Actuación' })).toBeChecked()
  })

  test('superar los tres ejercicios en actuación supera la lección 1 y abre la 2', async ({ page }) => {
    test.setTimeout(3 * ESPERA_ACTUACION_MS + 30_000)
    await abrirApp(page, '/#/juego/gtr.g1.e01/actuacion')

    for (const siguiente of ['Siguiente: ejercicio 2', 'Siguiente: ejercicio 3', null]) {
      await page.getByRole('button', { name: 'Empezar' }).click()
      await expect(page.getByText('Objetivo ★★ conseguido en este ejercicio')).toBeVisible({ timeout: ESPERA_ACTUACION_MS })
      if (siguiente) await page.getByRole('link', { name: siguiente }).click()
    }
    await expect(page.getByText('Lección superada')).toBeVisible()

    await page.goto('/#/temario')
    await expect(page.getByText('1 de 12 lecciones superadas')).toBeVisible()
    await expect(page.getByRole('link', { name: /Lección 2 · en curso.*Las cuerdas al aire/ })).toBeVisible()
  })

  test('en un móvil en vertical pide girarlo', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirApp(page, '/#/juego/gtr.g1.e01')

    await expect(page.getByText('Gira el móvil: la vista de juego se usa en horizontal.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeHidden()
  })
})
