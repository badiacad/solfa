// Genera los iconos PNG de la PWA a partir de public/icono.svg con el Chromium de Playwright
// (dependencia de desarrollo del proyecto). Si cambian los nombres, cambiarlos también en vite.config.ts.
// Uso: node scripts/generar-iconos.mjs (después de `npx playwright install chromium`).
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const PUBLICO = new URL('../public/', import.meta.url)

const ICONOS = [
  { fichero: 'icono-192.png', tamano: 192 },
  { fichero: 'icono-512.png', tamano: 512 },
  { fichero: 'apple-touch-icon.png', tamano: 180 },
]

const svg = await readFile(new URL('icono.svg', PUBLICO), 'utf-8')
const navegador = await chromium.launch()
try {
  for (const { fichero, tamano } of ICONOS) {
    const pagina = await navegador.newPage({ viewport: { width: tamano, height: tamano } })
    await pagina.setContent(
      `<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${tamano}" height="${tamano}" `)}</body></html>`,
    )
    const destino = fileURLToPath(new URL(fichero, PUBLICO))
    await pagina.screenshot({ path: destino, clip: { x: 0, y: 0, width: tamano, height: tamano } })
    await pagina.close()
    console.log(`${fichero} (${tamano}×${tamano})`)
  }
} finally {
  await navegador.close()
}
