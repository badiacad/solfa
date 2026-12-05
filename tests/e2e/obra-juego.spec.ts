import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { PULSOS_PREPARACION } from '../../src/juego/motorPractica.ts'
import { abrirApp } from './ayudas.ts'
import { microfonoSimulado } from './microfono.ts'

/**
 * Una obra se toca en la vista de juego (V4.8a) con el micrófono simulado de Chromium. El WAV es la propia obra
 * (Joy to the World, 15 notas): empieza a sonar con la partida, tras los pulsos de preparación, y cada nota dura
 * la mayor parte de su valor para que cada una tenga su ataque.
 */
const ID_OBRA = 'obra.joy-to-the-world.gtr'
const TITULO = 'Joy to the World'
const SEGUNDOS_POR_MINUTO = 60
const FRACCION_SONADA = 0.8
const COLA_S = 3
const ESPERA_FINAL_MS = 40_000

interface NotaDeObra {
  midi: number
  inicio: number
  duracion: number
}
const lista = JSON.parse(readFileSync(`content/gtr/g1/obras/joy-to-the-world.notas.json`, 'utf-8')) as { tempo: { ppm: number }[]; notas: NotaDeObra[] }
const pulsoS = SEGUNDOS_POR_MINUTO / lista.tempo[0]!.ppm
const preparacionS = PULSOS_PREPARACION * pulsoS
const notas = lista.notas.map((nota) => ({ hz: hzDeMidi(nota.midi), inicioS: preparacionS + nota.inicio * pulsoS, duracionS: nota.duracion * pulsoS * FRACCION_SONADA }))
const finalS = Math.max(...notas.map((nota) => nota.inicioS + nota.duracionS))

test.use(microfonoSimulado('joy-to-the-world', generarSenal({ duracionS: finalS + COLA_S, notas })))

test.describe('tocar una obra', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('práctica de punta a punta: desde la ficha hasta el resumen y de vuelta a la obra', async ({ page }) => {
    test.setTimeout(ESPERA_FINAL_MS + 30_000)
    await abrirApp(page, '/#/repertorio')
    await page.getByRole('link', { name: new RegExp(TITULO) }).click()
    await page.getByRole('link', { name: 'Práctica' }).click()

    await expect(page).toHaveURL(new RegExp(`#/juego/${ID_OBRA.replaceAll('.', '\\.')}$`))
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible()
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Práctica terminada' })).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await page.getByRole('link', { name: 'Volver a la obra' }).click()
    await expect(page).toHaveURL(new RegExp(`#/obra/${ID_OBRA.replaceAll('.', '\\.')}$`))
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible()
  })

  test('actuación: termina con resultado y las estrellas de la obra suben en Repertorio, sin superar lecciones', async ({ page }) => {
    test.setTimeout(ESPERA_FINAL_MS + 30_000)
    await abrirApp(page, `/#/obra/${ID_OBRA}`)
    await page.getByRole('link', { name: 'Actuación' }).click()
    await expect(page).toHaveURL(new RegExp(`#/juego/${ID_OBRA.replaceAll('.', '\\.')}/actuacion$`))
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: /^Puntuación \d+$/ })).toBeVisible({ timeout: ESPERA_FINAL_MS })
    await expect(page.getByText(/Tus estrellas en esta obra: ★/)).toBeVisible()
    await expect(page.getByText('Lección superada')).toHaveCount(0)

    await page.getByRole('link', { name: 'Volver a la obra' }).last().click()
    await page.goto('/#/repertorio')
    const fila = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: new RegExp(TITULO) }) })
    await expect(fila.getByRole('img', { name: /^[123] estrellas? de 3$/ })).toBeVisible()
    await page.goto('/#/temario')
    await expect(page.getByText('0 de 12 lecciones superadas')).toBeVisible()
  })
})
