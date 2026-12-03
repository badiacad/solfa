import { expect, test } from '@playwright/test'

test('publica un manifiesto instalable', async ({ request }) => {
  const respuesta = await request.get('/manifest.webmanifest')
  expect(respuesta.ok()).toBe(true)

  const manifiesto = (await respuesta.json()) as {
    name: string
    display: string
    start_url: string
    icons: { sizes: string; purpose?: string }[]
  }
  expect(manifiesto).toMatchObject({ name: 'Solfa', display: 'standalone', start_url: '/' })
  expect(manifiesto.icons.map((icono) => icono.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(manifiesto.icons.some((icono) => icono.purpose === 'maskable')).toBe(true)
})

test('abre sin conexión una vez instalada', async ({ page, context, browserName }) => {
  // Playwright solo controla service workers en Chromium; WebKit y Firefox se prueban en los dispositivos.
  test.skip(browserName !== 'chromium', 'service workers solo en Chromium con Playwright')

  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: '¿En qué idioma quieres la app?' })).toBeVisible()
  // Sin esto, la recarga sin conexión podría salir de la caché HTTP y no probar la precaché.
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await page.reload()

  await expect(page.getByRole('heading', { level: 1, name: '¿En qué idioma quieres la app?' })).toBeVisible()
})
