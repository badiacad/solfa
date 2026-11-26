import { expect, test } from '@playwright/test'

const CASOS = [
  { navegador: 'ca-ES', esperado: 'ca', menu: 'Seccions' },
  { navegador: 'en-GB', esperado: 'en', menu: 'Sections' },
  { navegador: 'es-ES', esperado: 'es', menu: 'Secciones' },
  { navegador: 'fr-FR', esperado: 'es', menu: 'Secciones' },
] as const

for (const { navegador, esperado, menu } of CASOS) {
  test.describe(`navegador en ${navegador}`, () => {
    test.use({ locale: navegador })

    test(`la app se abre en ${esperado}`, async ({ page }) => {
      await page.goto('/')

      await expect(page.getByRole('navigation', { name: menu })).toHaveCount(1)
      await expect(page.locator('html')).toHaveAttribute('lang', esperado)
    })
  })
}
