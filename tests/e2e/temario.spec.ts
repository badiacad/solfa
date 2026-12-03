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
})
