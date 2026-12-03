import { afterEach, describe, expect, it, vi } from 'vitest'
import { TAMANO_BLOQUE } from '../bloque.ts'
import { NOMBRE_PROCESADOR } from './contrato.ts'

const TROZO_WORKLET = 128
const FS = 48_000

/** Simula el ámbito del AudioWorklet: la clase base con su puerto y `registerProcessor`. */
class ProcesadorSimulado {
  readonly port = { postMessage: vi.fn() }
}

type ClaseProcesador = new () => ProcesadorSimulado & { process(entradas: Float32Array[][]): boolean }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('procesador del AudioWorklet', () => {
  it('se registra con su nombre y manda un bloque entero cada dos trozos con su instante, transfiriendo su memoria', async () => {
    const registrados = new Map<string, ClaseProcesador>()
    vi.stubGlobal('AudioWorkletProcessor', ProcesadorSimulado)
    vi.stubGlobal('sampleRate', FS)
    vi.stubGlobal('currentTime', 2)
    vi.stubGlobal('registerProcessor', (nombre: string, clase: ClaseProcesador) => registrados.set(nombre, clase))
    await import('./procesador.worklet.ts')

    const Clase = registrados.get(NOMBRE_PROCESADOR)
    expect(Clase).toBeDefined()
    const procesador = new Clase!()
    const trozo = new Float32Array(TROZO_WORKLET).fill(0.5)

    expect(procesador.process([[trozo]])).toBe(true)
    expect(procesador.port.postMessage).not.toHaveBeenCalled()
    vi.stubGlobal('currentTime', 2 + TROZO_WORKLET / FS)
    procesador.process([[trozo]])
    expect(procesador.process([[]])).toBe(true)

    expect(procesador.port.postMessage).toHaveBeenCalledTimes(1)
    const [mensaje, transferidos] = procesador.port.postMessage.mock.calls[0]!
    const { bloque, inicioS } = mensaje
    expect(bloque).toHaveLength(TAMANO_BLOQUE)
    expect(inicioS).toBe(2)
    expect(transferidos).toHaveLength(1)
    expect(transferidos[0]).toBe(bloque.buffer)
  })
})
