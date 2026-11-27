import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi } from '../../src/audio/sintetico.ts'
import { abrirApp } from './ayudas.ts'

/**
 * El afinador con el micrófono simulado de Chromium, que reproduce en bucle un WAV: la cuerda 5 (La, 110 Hz)
 * generada 6 cents grave, como en la maqueta. Prueba de punta a punta la captura (AudioWorklet), el tono y la
 * pantalla. Solo en Chromium: WebKit y Firefox no tienen micrófono simulado con fichero.
 */
const LA_GRAVE = 45
const CENTS_GRAVE = -6
const DURACION_S = 1
const MAXIMO_16_BITS = 32767
const CABECERA_WAV = 44

function wavMono16(senal: Float32Array, frecuenciaMuestreo: number): Buffer {
  const datos = senal.length * 2
  const wav = Buffer.alloc(CABECERA_WAV + datos)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + datos, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16) // tamaño del bloque fmt
  wav.writeUInt16LE(1, 20) // PCM
  wav.writeUInt16LE(1, 22) // mono
  wav.writeUInt32LE(frecuenciaMuestreo, 24)
  wav.writeUInt32LE(frecuenciaMuestreo * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(datos, 40)
  senal.forEach((muestra, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, muestra)) * MAXIMO_16_BITS), CABECERA_WAV + 2 * i))
  return wav
}

const carpeta = resolve('test-results', 'audio')
mkdirSync(carpeta, { recursive: true })
const ficheroLa = resolve(carpeta, 'la-grave.wav')
const hz = hzDeMidi(LA_GRAVE) * 2 ** (CENTS_GRAVE / 1200)
writeFileSync(ficheroLa, wavMono16(generarSenal({ duracionS: DURACION_S, notas: [{ hz, inicioS: 0, duracionS: DURACION_S }] }), FRECUENCIA_MUESTREO))

const ARGUMENTOS_MICROFONO = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${ficheroLa}`]

// Las opciones de lanzamiento van fuera del describe (Playwright las exige así) y solo se aplican en Chromium.
test.use({
  launchOptions: async ({ browserName, launchOptions }, use) => {
    await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args ?? []), ...ARGUMENTOS_MICROFONO] } : launchOptions)
  },
  permissions: async ({ browserName }, use) => {
    await use(browserName === 'chromium' ? ['microphone'] : [])
  },
})

test.describe('afinador', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Micrófono simulado con fichero solo en Chromium')

  test('no pide el micrófono hasta pulsar el botón y lo suelta al salir', async ({ page }) => {
    // Cuenta las peticiones de micrófono y guarda sus pistas para ver si se paran.
    await page.addInitScript(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      const registro = { peticiones: 0, pistas: [] as MediaStreamTrack[] }
      Object.assign(window, { registroMicro: registro })
      navigator.mediaDevices.getUserMedia = async (restricciones) => {
        registro.peticiones += 1
        const flujo = await original(restricciones)
        registro.pistas.push(...flujo.getTracks())
        return flujo
      }
    })
    const registro = () =>
      page.evaluate(() => {
        const { peticiones, pistas } = (window as unknown as { registroMicro: { peticiones: number; pistas: MediaStreamTrack[] } }).registroMicro
        return { peticiones, estados: pistas.map((pista) => pista.readyState) }
      })
    await abrirApp(page, '/#/herramientas')

    await expect(page.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible()
    await expect(page.getByText('no se guarda ni se envía')).toBeVisible()
    expect((await registro()).peticiones).toBe(0)

    await page.getByRole('button', { name: 'Usar el micrófono' }).click()
    await expect(page.getByText(/A2 · cuerda 5/)).toBeVisible({ timeout: 10_000 })
    expect(await registro()).toEqual({ peticiones: 1, estados: ['live'] })

    await page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Temario' }).click()
    await expect.poll(async () => (await registro()).estados).toEqual(['ended'])
  })

  test('con la cuerda 5 sonando 6 cents grave, dice A2, cuerda 5 y un poco grave', async ({ page }) => {
    await abrirApp(page, '/#/herramientas')
    await page.getByRole('button', { name: 'Usar el micrófono' }).click()

    await expect(page.getByText(/A2 · cuerda 5 · 109,[0-9] Hz/)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/Un poco grave · −[4-8] cents/)).toBeVisible()
    await expect(page.getByText('Tensa la clavija poco a poco')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Cuerda 5, La/ })).toHaveAttribute('aria-current', 'true')
  })

  test('por cuerda compara con la elegida: con el La sonando, la 6.ª sale bastante aguda', async ({ page }) => {
    await abrirApp(page, '/#/herramientas')
    await page.getByRole('button', { name: 'Usar el micrófono' }).click()
    await page.getByRole('button', { name: /^Cuerda 6, Mi/ }).click()

    await expect(page.getByRole('radio', { name: 'Por cuerda' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByText(/Bastante aguda · \+49[0-9] cents/)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Afloja la clavija poco a poco')).toBeVisible()
  })

})
