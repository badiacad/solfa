import { expect, test } from '@playwright/test'

const CASOS = [
  { navegador: 'ca-ES', esperado: 'ca' },
  { navegador: 'en-GB', esperado: 'en' },
  { navegador: 'es-ES', esperado: 'es' },
  { navegador: 'fr-FR', esperado: 'es' },
] as const

for (const { navegador, esperado } of CASOS) {
  test.describe(`navegador en ${navegador}`, () => {
    test.use({ locale: navegador })

    test(`la app se abre en ${esperado}`, async ({ page }) => {
      await page.goto('/')

      await expect(page.getByRole('heading', { name: 'Solfa' })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', esperado)
    })
  })
}
