import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

test.describe('temario (P5)', () => {
  test('muestra las 12 lecciones del grado 1: la primera en curso y las demás bloqueadas', async ({ page }) => {
    await abrirApp(page, '/#/temario')

    await expect(page.getByRole('heading', { level: 1, name: 'Temario' })).toBeVisible()
    await expect(page.getByText('0 de 12 lecciones superadas')).toBeVisible()
    await expect(page.getByRole('link', { name: /Lección 1 · en curso.*La guitarra y la postura/ })).toBeVisible()
    await expect(page.getByRole('img', { name: 'Bloqueada' })).toHaveCount(11)
    await expect(page.getByRole('link', { name: /Las cuerdas al aire/ })).toHaveCount(0)
  })

  test('la lección en curso lleva a su página', async ({ page }) => {
    await abrirApp(page, '/#/temario')

    await page.getByRole('link', { name: /La guitarra y la postura/ }).click()

    await expect(page).toHaveURL(/#\/leccion\/gtr\.g1\.l01$/)
  })

  test('«¿Ya sabes? Prueba de nivel» abre la prueba con sus 4 ejercicios', async ({ page }) => {
    await abrirApp(page, '/#/temario')

    await page.getByRole('link', { name: /¿Ya sabes\?\s*Prueba de nivel/ }).click()

    await expect(page).toHaveURL(/#\/prueba\/gtr\.g1\.prueba$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Prueba de nivel · Grado 1' })).toBeVisible()
    await expect(page.getByText(/Consigue ★★ en estos ejercicios/)).toBeVisible()
    await expect(page.getByRole('listitem').filter({ has: page.getByRole('link', { name: /^Tocar/ }) })).toHaveCount(4)
    await expect(page.getByText('sin hacer')).toHaveCount(4)
  })

  test('un ejercicio de la prueba se toca aunque su lección esté bloqueada, y se sale a la prueba', async ({ page }) => {
    await abrirApp(page, '/#/prueba/gtr.g1.prueba')

    await page.getByRole('link', { name: /^Tocar/ }).first().click()

    await expect(page).toHaveURL(/#\/juego\/gtr\.g1\.e09\/prueba$/)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
    await expect(page.getByText('Esta lección se abre al superar la anterior.')).toHaveCount(0)

    await page.getByRole('link', { name: 'Salir del ejercicio' }).click()

    await expect(page).toHaveURL(/#\/prueba\/gtr\.g1\.prueba$/)
  })
})
