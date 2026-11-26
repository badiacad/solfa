import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

test.describe('inicio (P4)', () => {
  test('saluda, muestra la lección en curso y lleva a ella', async ({ page }) => {
    await abrirApp(page)

    await expect(page.getByRole('heading', { level: 1, name: /^(Buenos días|Buenas tardes|Buenas noches)$/ })).toBeVisible()
    await expect(page.getByText('Exámenes graduados · Guitarra · Grado 1')).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'La guitarra y la postura' })).toBeVisible()

    await page.getByRole('link', { name: 'Continuar' }).click()

    await expect(page).toHaveURL(/#\/leccion\/gtr\.g1\.l01$/)
  })

  test('en el móvil, el botón de perfil abre ajustes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirApp(page)

    await page.getByRole('main').getByRole('link', { name: 'Perfil y ajustes' }).click()

    await expect(page).toHaveURL(/#\/ajustes$/)
  })
})
