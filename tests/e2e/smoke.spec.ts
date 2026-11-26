import { expect, test } from '@playwright/test'

test('la app carga con el título Solfa', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('Solfa')
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(1)
})
