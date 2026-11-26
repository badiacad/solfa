import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

type Tema = 'claro' | 'oscuro'

const tokens = JSON.parse(readFileSync('design/tokens.json', 'utf-8')) as {
  color: Record<Tema, { fondo: string }>
}

function hexARgb(hex: string): string {
  const [rojo, verde, azul] = [1, 3, 5].map((inicio) => Number.parseInt(hex.slice(inicio, inicio + 2), 16))
  return `rgb(${rojo}, ${verde}, ${azul})`
}

const FONDO: Record<Tema, string> = {
  claro: hexARgb(tokens.color.claro.fondo),
  oscuro: hexARgb(tokens.color.oscuro.fondo),
}

async function fondoDelCuerpo(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor)
}

async function fijarTema(page: Page, tema: Tema): Promise<void> {
  await page.evaluate((valor) => document.documentElement.setAttribute('data-tema', valor), tema)
}

test.describe('tema', () => {
  test('sigue al dispositivo en claro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')

    expect(await fondoDelCuerpo(page)).toBe(FONDO.claro)
  })

  test('sigue al dispositivo en oscuro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')

    expect(await fondoDelCuerpo(page)).toBe(FONDO.oscuro)
  })

  test('data-tema claro se impone a un dispositivo oscuro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await fijarTema(page, 'claro')

    expect(await fondoDelCuerpo(page)).toBe(FONDO.claro)
  })

  test('data-tema oscuro se impone a un dispositivo claro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await fijarTema(page, 'oscuro')

    expect(await fondoDelCuerpo(page)).toBe(FONDO.oscuro)
  })

  test('carga la fuente de interfaz incluida', async ({ page }) => {
    await page.goto('/')

    // load() devuelve las caras de la fuente que se han descargado y están listas.
    const carasCargadas = await page.evaluate(async () => {
      const caras = await document.fonts.load('16px "Source Sans 3 Variable"')
      return caras.length
    })
    expect(carasCargadas).toBeGreaterThan(0)
  })
})
