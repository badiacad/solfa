import { expect, test } from '@playwright/test'
import { completarPrimerUso } from './ayudas.ts'

test.describe('primer uso (U10)', () => {
  test('recorre los 4 pasos y entra en la app; al volver no se repite', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: '¿En qué idioma quieres la app?' })).toBeVisible()
    await expect(page.getByRole('radio', { name: /Español/ })).toBeChecked()
    await expect(page.getByRole('img', { name: 'Paso 1 de 4' })).toBeVisible()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: '¿Qué quieres aprender?' })).toBeVisible()
    await expect(page.getByRole('radio', { name: /Guitarra/ })).toBeChecked()
    await expect(page.getByRole('radio', { name: /Piano/ })).toBeDisabled()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('radio', { name: /Exámenes graduados/ })).toBeChecked()
    await expect(page.getByRole('radio', { name: /Conservatorio/ })).toBeDisabled()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('radio', { name: /15 min/ })).toBeChecked()
    await page.getByRole('radio', { name: /30 min/ }).click()
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Ajustemos el oído de Solfa' })).toBeVisible()
    await page.getByRole('link', { name: 'Ahora no' }).click()
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(1)
    await page.reload()
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(1)

    const objetivoGuardado = await page.evaluate(
      () =>
        new Promise((resolver, fallar) => {
          const apertura = indexedDB.open('solfa')
          apertura.onerror = () => fallar(apertura.error)
          apertura.onsuccess = () => {
            const lectura = apertura.result.transaction('ajustes').objectStore('ajustes').get('objetivoDiario')
            lectura.onsuccess = () => resolver((lectura.result as { valor: number } | undefined)?.valor)
          }
        }),
    )
    expect(objetivoGuardado).toBe(30)
  })

  test('elegir catalán cambia el idioma al momento y se guarda', async ({ page }) => {
    await page.goto('/')

    await page.getByRole('radio', { name: /Català/ }).click()

    // "Detectado" sigue en el idioma del dispositivo, no en el elegido.
    await expect(page.getByRole('radio', { name: /Español/ })).toContainText('Detectada')

    await expect(page.getByRole('heading', { level: 1, name: 'En quina llengua vols l’app?' })).toBeVisible()
    for (let paso = 0; paso < 3; paso += 1) await page.getByRole('button', { name: 'Continua' }).click()
    await page.getByRole('button', { name: 'Comença' }).click()
    await expect(page.getByRole('heading', { level: 1, name: "Ajustem l'oïda de Solfa" })).toBeVisible()
    await page.getByRole('link', { name: 'Ara no' }).click()
    await expect(page.getByRole('navigation', { name: 'Seccions' })).toHaveCount(1)
    await page.reload()

    await expect(page.getByRole('navigation', { name: 'Seccions' })).toHaveCount(1)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ca')
  })

  test('atrás vuelve al paso anterior', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await page.getByRole('button', { name: 'Atrás' }).click()

    await expect(page.getByRole('img', { name: 'Paso 1 de 4' })).toBeVisible()
  })

  test('el ayudante deja la app lista', async ({ page }) => {
    await page.goto('/')
    await completarPrimerUso(page)
  })
})
