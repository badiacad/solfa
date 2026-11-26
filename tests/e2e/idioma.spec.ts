import { expect, test } from '@playwright/test'

const CASOS = [
  { navegador: 'ca-ES', esperado: 'ca', titulo: 'En quina llengua vols l’app?' },
  { navegador: 'en-GB', esperado: 'en', titulo: 'Which language do you want the app in?' },
  { navegador: 'es-ES', esperado: 'es', titulo: '¿En qué idioma quieres la app?' },
  { navegador: 'fr-FR', esperado: 'es', titulo: '¿En qué idioma quieres la app?' },
] as const

for (const { navegador, esperado, titulo } of CASOS) {
  test.describe(`navegador en ${navegador}`, () => {
    test.use({ locale: navegador })

    test(`la app se abre en ${esperado}`, async ({ page }) => {
      await page.goto('/')

      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', esperado)
    })
  })
}
