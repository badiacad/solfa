import { expect, test } from '@playwright/test'
import { abrirApp } from './ayudas.ts'

test.describe('lección (P6)', () => {
  test('muestra la explicación, el diagrama, los ejercicios y el botón de seguir', async ({ page }) => {
    await abrirApp(page, '/#/leccion/gtr.g1.l01')

    await expect(page.getByRole('heading', { level: 1, name: 'La guitarra y la postura' })).toBeVisible()
    await expect(page.getByText('Lección 1 de 3')).toBeVisible()
    await expect(page.getByRole('img', { name: 'cuerda 1, traste 0: Mi' })).toBeVisible()
    await expect(page.getByText('sin hacer')).toHaveCount(3)
    await expect(page.getByRole('link', { name: 'Seguir con el ejercicio 1' })).toHaveAttribute('href', '#/juego/gtr.g1.e01')
  })

  test('el ejercicio todavía no existe y lo dice (llega con el audio)', async ({ page }) => {
    await abrirApp(page, '/#/leccion/gtr.g1.l01')

    await page.getByRole('link', { name: 'Seguir con el ejercicio 1' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Ejercicio' })).toBeVisible()
    await expect(page.getByText('Llega más adelante')).toBeVisible()
  })

  test('una lección bloqueada no deja empezar', async ({ page }) => {
    await abrirApp(page, '/#/leccion/gtr.g1.l03')

    await expect(page.getByRole('heading', { level: 1, name: 'Mi, Fa y Sol en la primera cuerda' })).toBeVisible()
    await expect(page.getByText('Esta lección se abre al superar la anterior.')).toBeVisible()
    await expect(page.getByRole('link', { name: /Seguir con el ejercicio/ })).toHaveCount(0)
  })

  test('la flecha vuelve al temario', async ({ page }) => {
    await abrirApp(page, '/#/leccion/gtr.g1.l01')

    await page.getByRole('link', { name: 'Volver al temario' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Temario' })).toBeVisible()
  })
})
