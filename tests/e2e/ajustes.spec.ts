import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

test.describe('ajustes (P14)', () => {
  test('muestra lo que se puede cambiar y lo que llega más adelante', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible()
    await expect(page.getByText('Guitarra · Grado 1')).toBeVisible()
    await expect(page.getByText('Llega más adelante', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Calibrar' })).toHaveAttribute('href', '#/calibracion')
  })

  test('sin cuenta, la fila de copias y sincronización invita a entrar', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByText('Copias y sincronización', { exact: true })).toBeVisible()
    await expect(page.getByText('Entra con tu cuenta para tener tu progreso en todos tus dispositivos')).toBeVisible()
  })

  test('acerca de: licencia GPL y enlace al código en otra pestaña', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByRole('heading', { level: 2, name: 'Acerca de' })).toBeVisible()
    await expect(page.getByText('GPL-3.0 o posterior', { exact: true })).toBeVisible()
    await expect(page.getByText(/aubio \(GPL-3\.0\)/)).toBeVisible()
    const enlace = page.getByRole('link', { name: 'Ver en GitHub' })
    await expect(enlace).toHaveAttribute('href', 'https://github.com/badiacad/solfa')
    await expect(enlace).toHaveAttribute('target', '_blank')
    await expect(enlace).toHaveAttribute('rel', 'noopener noreferrer')
  })

  test('instrumento e itinerario: lo elegido marcado y lo que no existe, apagado (U11)', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    const instrumento = page.getByRole('radiogroup', { name: 'Instrumento' })
    await expect(instrumento.getByRole('radio', { name: 'Guitarra' })).toBeChecked()
    for (const nombre of ['Bajo', 'Piano', 'Voz']) {
      await expect(instrumento.getByRole('radio', { name: nombre })).toBeDisabled()
    }
    const itinerario = page.getByRole('radiogroup', { name: 'Itinerario' })
    await expect(itinerario.getByRole('radio', { name: 'Exámenes graduados' })).toBeChecked()
    await expect(itinerario.getByRole('radio', { name: 'Conservatorio' })).toBeDisabled()
    await expect(page.getByText('Lo apagado llega más adelante.')).toBeVisible()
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

  test('tus datos: exportar descarga solfa-AAAA-MM-DD.json con la cabecera del formato', async ({ page }) => {
    await abrirApp(page, '/#/ajustes')

    await expect(page.getByRole('heading', { level: 2, name: 'Tus datos' })).toBeVisible()
    const descarga = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar', exact: true }).click()
    const archivo = await descarga

    expect(archivo.suggestedFilename()).toMatch(/^solfa-\d{4}-\d{2}-\d{2}\.json$/)
    const ruta = await archivo.path()
    const exportacion = JSON.parse(readFileSync(ruta, 'utf-8')) as Record<string, unknown>
    expect(exportacion).toMatchObject({ formato: 'solfa-exportacion', version: 1 })
    expect(Array.isArray(exportacion.ajustes)).toBe(true)
    expect(Array.isArray(exportacion.intentos)).toBe(true)
  })
})
