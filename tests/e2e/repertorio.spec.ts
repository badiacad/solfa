import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

const OBRAS_GRADO_1 = 6
const ESPERA_DIBUJO_MS = 30_000

test.describe('repertorio (P10)', () => {
  test('lista las 6 obras de grado 1, sin candado, y cada una abre su ficha con la licencia', async ({ page }) => {
    await abrirApp(page, '/#/repertorio')

    await expect(page.getByRole('heading', { level: 1, name: 'Repertorio' })).toBeVisible()
    const obras = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: /Desde la lección/ }) })
    await expect(obras).toHaveCount(OBRAS_GRADO_1)
    await expect(page.getByRole('img', { name: 'Bloqueada' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Au clair de la lune/ })).toContainText('Desde la lección 5 · 4/4')

    await page.getByRole('link', { name: /Oda a la alegría/ }).click()

    await expect(page).toHaveURL(/#\/obra\/obra\.oda-a-la-alegria\.gtr$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeVisible()
    await expect(page.getByText('Licencia y origen')).toBeVisible()

    await page.getByRole('link', { name: 'Volver a Repertorio' }).click()

    await expect(page).toHaveURL(/#\/repertorio$/)
  })

  for (const tema of ['claro', 'oscuro'] as const) {
    test(`la ficha de una obra dibuja su partitura con alphaTab en tema ${tema}`, async ({ page }) => {
      await abrirApp(page, '/#/repertorio')
      await page.evaluate((valor) => document.documentElement.setAttribute('data-tema', valor), tema)

      await page.getByRole('link', { name: /Oda a la alegría/ }).click()

      await expect(page.locator('[data-dibujada="true"]')).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
      await expect(page.locator('[data-dibujada="true"] svg').first()).toBeVisible()
      await expect(page.getByText('Dibujando la partitura…')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Práctica' })).toHaveAttribute('href', '#/juego/obra.oda-a-la-alegria.gtr')
      await expect(page.getByRole('link', { name: 'Actuación' })).toHaveAttribute('href', '#/juego/obra.oda-a-la-alegria.gtr/actuacion')
    })
  }

  test('un id de obra desconocido lleva a Repertorio', async ({ page }) => {
    await abrirApp(page, '/#/obra/obra.no-existe.gtr')

    await expect(page).toHaveURL(/#\/repertorio$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Repertorio' })).toBeVisible()
  })
})
