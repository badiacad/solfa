import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

test.describe('ajustes (P14)', () => {
  test('muestra lo que se puede cambiar y lo que llega más adelante', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible()
    await expect(page.getByText('Exámenes graduados')).toBeVisible()
    await expect(page.getByText('Guitarra · Grado 1')).toBeVisible()
    await expect(page.getByText('Llega más adelante')).toHaveCount(1)
    await expect(page.getByRole('link', { name: 'Calibrar' })).toHaveAttribute('href', '#/calibracion')
  })

  test('el tema oscuro se aplica al momento y se guarda', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await abrirApp(page, '/#/ajustes')

    await page.getByRole('radio', { name: 'Oscuro' }).click()

    await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')

    await page.getByRole('radio', { name: 'Auto' }).click()
    await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.+/)
  })

  test('cambiar el idioma traduce la app y se guarda', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await page.getByRole('radio', { name: 'English' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  })

  test('el objetivo diario se cambia con las pastillas', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await page.getByRole('radio', { name: '30 min' }).click()

    await expect(page.getByRole('radio', { name: '30 min' })).toBeChecked()
    await page.reload()
    await expect(page.getByRole('radio', { name: '30 min' })).toBeChecked()
  })

  test('sin Firebase configurado, la cuenta lo dice y no se conecta con Google', async ({ page }) => {
    const peticiones: string[] = []
    page.on('request', (peticion) => peticiones.push(peticion.url()))
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByRole('heading', { level: 2, name: 'Cuenta' })).toBeVisible()
    await expect(page.getByText('Cuenta de Google')).toBeVisible()
    await expect(page.getByText('Sin configurar')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entrar con Google' })).toHaveCount(0)
    expect(peticiones.filter((url) => /googleapis|firebase|gstatic/.test(url))).toEqual([])
  })
})
