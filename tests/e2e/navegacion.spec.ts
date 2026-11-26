import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

const MOVIL = { width: 390, height: 844 }
const PC = { width: 1440, height: 900 }

test.describe('navegación', () => {
  test('en el móvil, la barra inferior lleva a cada sección', async ({ page }) => {
    await page.setViewportSize(MOVIL)
    await abrirApp(page)
    const barra = page.getByRole('navigation', { name: 'Secciones' })

    await expect(barra).toHaveCount(1)
    await barra.getByRole('link', { name: 'Temario' }).click()

    await expect(page).toHaveURL(/#\/temario$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Temario' })).toBeVisible()
    await expect(barra.getByRole('link', { name: 'Temario' })).toHaveAttribute('aria-current', 'page')
  })

  test('en el PC, el menú lateral lleva a ajustes', async ({ page }) => {
    await page.setViewportSize(PC)
    await abrirApp(page)
    const menu = page.getByRole('navigation', { name: 'Secciones' })

    await expect(menu).toHaveCount(1)
    await menu.getByRole('link', { name: 'Perfil y ajustes' }).click()

    await expect(page).toHaveURL(/#\/ajustes$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Perfil y ajustes' })).toBeVisible()
  })

  test('atrás vuelve a la sección anterior', async ({ page }) => {
    await abrirApp(page, '/#/temario')
    await page.goto('/#/herramientas')
    await expect(page.getByRole('heading', { level: 1, name: 'Herramientas' })).toBeVisible()

    await page.goBack()

    await expect(page).toHaveURL(/#\/temario$/)

    await expect(page.getByRole('heading', { level: 1, name: 'Temario' })).toBeVisible()
  })

  test('las secciones que aún no existen lo dicen', async ({ page }) => {
    await abrirApp(page, '/#/repertorio')

    await expect(page.getByText('Llega más adelante')).toBeVisible()
  })
})
