import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { test } from '@playwright/test'
import { FRECUENCIA_MUESTREO } from '../../src/audio/sintetico.ts'

/**
 * Micrófono simulado de Chromium: reproduce en bucle un WAV generado (S11.1: sonidos de guitarra por ordenador).
 * Solo Chromium lo tiene con fichero; en WebKit y Firefox estos e2e se saltan.
 */

const MAXIMO_16_BITS = 32767
const CABECERA_WAV = 44
const TAMANO_FMT = 16
const FORMATO_PCM = 1
const CANALES = 1
const BYTES_MUESTRA = 2
const BITS_MUESTRA = 16

function wavMono16(senal: Float32Array, frecuenciaMuestreo: number): Buffer {
  const datos = senal.length * BYTES_MUESTRA
  const wav = Buffer.alloc(CABECERA_WAV + datos)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(CABECERA_WAV - 8 + datos, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(TAMANO_FMT, 16)
  wav.writeUInt16LE(FORMATO_PCM, 20)
  wav.writeUInt16LE(CANALES, 22)
  wav.writeUInt32LE(frecuenciaMuestreo, 24)
  wav.writeUInt32LE(frecuenciaMuestreo * BYTES_MUESTRA, 28)
  wav.writeUInt16LE(BYTES_MUESTRA, 32)
  wav.writeUInt16LE(BITS_MUESTRA, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(datos, 40)
  senal.forEach((muestra, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, muestra)) * MAXIMO_16_BITS), CABECERA_WAV + BYTES_MUESTRA * i))
  return wav
}

/** Escribe el WAV en test-results y devuelve las opciones de `test.use` que lo ponen como micrófono en Chromium. */
export function microfonoSimulado(nombre: string, senal: Float32Array): Parameters<typeof test.use>[0] {
  const carpeta = resolve('test-results', 'audio')
  mkdirSync(carpeta, { recursive: true })
  const fichero = resolve(carpeta, `${nombre}.wav`)
  writeFileSync(fichero, wavMono16(senal, FRECUENCIA_MUESTREO))
  const argumentos = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${fichero}`]
  return {
    launchOptions: async ({ browserName, launchOptions }, use) => {
      await use(browserName === 'chromium' ? { ...launchOptions, args: [...(launchOptions.args ?? []), ...argumentos] } : launchOptions)
    },
    permissions: async ({ browserName }, use) => {
      await use(browserName === 'chromium' ? ['microphone'] : [])
    },
  }
}
