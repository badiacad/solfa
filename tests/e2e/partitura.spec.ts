import { expect, test, type Page } from '@playwright/test'

// Página interna sin enlaces desde la app (src/notation/paginaPrueba.tsx): dibuja un MusicXML con alphaTab.
const PAGINA = '/partitura-prueba.html'
const ESPERA_DIBUJO_MS = 30_000

async function abrirPartitura(page: Page, tema?: 'claro' | 'oscuro') {
  await page.goto(tema ? `${PAGINA}?tema=${tema}` : PAGINA)
  await expect(page.locator('[data-dibujada="true"]')).toBeVisible({ timeout: ESPERA_DIBUJO_MS })
}

/** Colores de relleno que alphaTab ha puesto en el SVG (notas, líneas, números de la tablatura). */
const coloresDelSvg = (page: Page) =>
  page.evaluate(() => [...new Set([...document.querySelectorAll('svg [fill], svg [stroke]')].flatMap((e) => [e.getAttribute('fill'), e.getAttribute('stroke')]).filter(Boolean))].sort())

test('dibuja el MusicXML con pentagrama y tablatura', async ({ page }) => {
  await abrirPartitura(page)

  await expect(page.locator('svg').first()).toBeVisible()
  await expect(page.getByText('Melodía de prueba')).toBeVisible()
  // Pentagrama (5 líneas) y tablatura (6 líneas): dos sistemas de líneas en el mismo compás.
  const lineas = await page.locator('svg rect').count()
  expect(lineas).toBeGreaterThanOrEqual(11)
  // La tablatura numera los trastes (0 y 3 en la melodía de prueba).
  await expect(page.locator('svg text', { hasText: /^3$/ }).first()).toBeAttached()
})

test('usa los colores del tema claro y del oscuro', async ({ page }) => {
  await abrirPartitura(page, 'claro')
  await expect.poll(() => coloresDelSvg(page)).toContain('#2B2420') // --color-texto claro

  await abrirPartitura(page, 'oscuro')
  await expect.poll(() => coloresDelSvg(page)).toContain('#F1E9DC') // --color-texto oscuro
  expect(await coloresDelSvg(page)).not.toContain('#2B2420')
})

test('dibuja sin conexión una vez instalada la app', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service workers solo en Chromium con Playwright')

  // La página de prueba no está en la precaché (no es parte de la app): se guarda aquí su HTML y su script de
  // entrada, y se sirven sin red. alphaTab y Bravura sí salen de la precaché del service worker.
  const propios = new Map<string, { body: Buffer; contentType: string }>()
  page.on('response', async (respuesta) => {
    const { pathname } = new URL(respuesta.url())
    if (pathname.includes('partitura-prueba')) propios.set(pathname, { body: await respuesta.body(), contentType: respuesta.headers()['content-type'] ?? '' })
  })
  await page.goto(PAGINA)
  await expect(page.locator('[data-dibujada="true"]')).toBeVisible({ timeout: ESPERA_DIBUJO_MS })

  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await context.route(/partitura-prueba/, (ruta) => {
    const guardado = propios.get(new URL(ruta.request().url()).pathname)
    return guardado ? ruta.fulfill(guardado) : ruta.abort()
  })
  await abrirPartitura(page)

  await expect(page.getByText('Melodía de prueba')).toBeVisible()
})
