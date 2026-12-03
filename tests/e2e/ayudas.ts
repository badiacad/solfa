import { expect, type Page } from '@playwright/test'

/** Completa el primer uso con las opciones por defecto (idioma detectado, guitarra, graduados, 15 min). */
export async function completarPrimerUso(page: Page): Promise<void> {
  for (let paso = 0; paso < 3; paso += 1) {
    await page.getByRole('button', { name: 'Continuar' }).click()
  }
  await page.getByRole('button', { name: 'Empezar' }).click()
  // Tras el primer uso llega la prueba de sonido y la calibración (S11.1); aquí se deja para luego.
  await page.getByRole('link', { name: 'Ahora no' }).click()
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(1)
}

/** Abre una ruta de la app ya configurada (con el primer uso hecho). */
export async function abrirApp(page: Page, ruta = '/'): Promise<void> {
  await page.goto('/')
  await completarPrimerUso(page)
  if (ruta !== '/') await page.goto(ruta)
}
