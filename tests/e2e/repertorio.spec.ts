import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

const OBRAS_GRADO_1 = 6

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

  test('un id de obra desconocido lleva a Repertorio', async ({ page }) => {
    await abrirApp(page, '/#/obra/obra.no-existe.gtr')

    await expect(page).toHaveURL(/#\/repertorio$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Repertorio' })).toBeVisible()
  })
})
