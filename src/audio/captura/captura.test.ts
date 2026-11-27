import { describe, expect, it, vi } from 'vitest'
import { ErrorCaptura, iniciarCaptura, motivoDe, type EntornoAudio } from './captura.ts'
import { NOMBRE_PROCESADOR } from './contrato.ts'

const FS = 48_000

/** Navegador simulado: micrófono, contexto de audio y nodo del worklet, con lo que la captura les pide. */
function entornoSimulado(cambios: Partial<EntornoAudio> = {}, opciones: { fallaAddModule?: boolean } = {}) {
  const pista = { stop: vi.fn() }
  const flujo = { getTracks: () => [pista], getAudioTracks: () => [{ label: 'Micrófono interno' }] } as unknown as MediaStream
  const puerto: { onmessage: ((evento: MessageEvent) => void) | null } = { onmessage: null }
  const nodo = { port: puerto, disconnect: vi.fn() } as unknown as AudioWorkletNode
  const fuente = { connect: vi.fn() }
  const contexto = {
    sampleRate: FS,
    currentTime: 3.5,
    destination: {},
    createOscillator: vi.fn(() => ({ frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: () => ({ connect: vi.fn() }) })),
    createGain: vi.fn(() => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } })),
    audioWorklet: { addModule: vi.fn(async () => (opciones.fallaAddModule ? Promise.reject(new Error('worklet')) : undefined)) },
    createMediaStreamSource: vi.fn(() => fuente),
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  }
  const crearNodo = vi.fn(() => nodo)
  const pedirMicrofono = vi.fn(async () => flujo)
  const entorno: EntornoAudio = {
    compatible: () => true,
    pedirMicrofono,
    crearContexto: () => contexto as unknown as AudioContext,
    crearNodo,
    ...cambios,
  }
  return { entorno, pista, puerto, nodo, fuente, contexto, crearNodo, pedirMicrofono }
}

describe('iniciarCaptura', () => {
  it('pide el micrófono sin procesar, conecta el worklet y entrega sus bloques', async () => {
    const simulado = entornoSimulado()
    const bloques: [Float32Array, number][] = []

    const captura = await iniciarCaptura((bloque, inicioS) => bloques.push([bloque, inicioS]), simulado.entorno)
    simulado.puerto.onmessage?.({ data: { bloque: new Float32Array(4), inicioS: 1.25 } } as MessageEvent)

    expect(captura.frecuenciaMuestreo).toBe(FS)
    expect(captura.nombreMicrofono).toBe('Micrófono interno')
    expect(simulado.pedirMicrofono).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    expect(simulado.crearNodo).toHaveBeenCalledWith(simulado.contexto, NOMBRE_PROCESADOR)
    expect(simulado.fuente.connect).toHaveBeenCalledWith(simulado.nodo)
    expect(bloques).toEqual([[new Float32Array(4), 1.25]])
  })

  it('da la hora del reloj de audio y toca los clics en él', async () => {
    const simulado = entornoSimulado()
    const captura = await iniciarCaptura(() => {}, simulado.entorno)

    captura.sonarClics([4, 4.5])

    expect(captura.ahoraS()).toBe(3.5)
    expect(simulado.contexto.createOscillator).toHaveBeenCalledTimes(2)
  })

  it('sin nombre de micrófono da un nombre vacío', async () => {
    const simulado = entornoSimulado({
      pedirMicrofono: async () => ({ getTracks: () => [], getAudioTracks: () => [] }) as unknown as MediaStream,
    })

    expect((await iniciarCaptura(() => {}, simulado.entorno)).nombreMicrofono).toBe('')
  })

  it('al detener suelta el micrófono y cierra el audio, y una segunda vez no hace nada', async () => {
    const simulado = entornoSimulado()
    const captura = await iniciarCaptura(() => {}, simulado.entorno)

    await captura.detener()
    await captura.detener()

    expect(simulado.pista.stop).toHaveBeenCalledTimes(1)
    expect(simulado.contexto.close).toHaveBeenCalledTimes(1)
    expect(simulado.puerto.onmessage).toBeNull()
  })

  it('sin soporte de micrófono o AudioWorklet no pide permiso', async () => {
    const simulado = entornoSimulado({ compatible: () => false })

    await expect(iniciarCaptura(() => {}, simulado.entorno)).rejects.toMatchObject({ motivo: 'noCompatible' })
    expect(simulado.pedirMicrofono).not.toHaveBeenCalled()
  })

  it('si se deniega el permiso, avisa con su motivo', async () => {
    const simulado = entornoSimulado({ pedirMicrofono: () => Promise.reject(new DOMException('', 'NotAllowedError')) })

    const error = await iniciarCaptura(() => {}, simulado.entorno).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ErrorCaptura)
    expect(error).toMatchObject({ motivo: 'permisoDenegado' })
  })

  it('si falla el worklet, suelta el micrófono y cierra el audio', async () => {
    const simulado = entornoSimulado({}, { fallaAddModule: true })

    await expect(iniciarCaptura(() => {}, simulado.entorno)).rejects.toMatchObject({ motivo: 'otro' })
    expect(simulado.pista.stop).toHaveBeenCalled()
    expect(simulado.contexto.close).toHaveBeenCalled()
  })

  it('si no se puede crear el contexto de audio, también suelta el micrófono', async () => {
    const simulado = entornoSimulado({
      crearContexto: () => {
        throw new DOMException('', 'NotSupportedError')
      },
    })

    await expect(iniciarCaptura(() => {}, simulado.entorno)).rejects.toMatchObject({ motivo: 'otro' })
    expect(simulado.pista.stop).toHaveBeenCalled()
  })
})

describe('motivoDe', () => {
  it.each([
    ['NotAllowedError', 'permisoDenegado'],
    ['SecurityError', 'permisoDenegado'],
    ['NotFoundError', 'sinMicrofono'],
    ['OverconstrainedError', 'sinMicrofono'],
    ['AbortError', 'otro'],
  ])('%s → %s', (nombre, motivo) => {
    expect(motivoDe(new DOMException('', nombre))).toBe(motivo)
  })

  it('un error que no es del navegador → otro', () => {
    expect(motivoDe(new Error('x'))).toBe('otro')
  })
})
