import urlProcesador from './procesador.worklet.ts?worker&url'
import { NOMBRE_PROCESADOR } from './nombre.ts'

/** Sin cancelación de eco, supresión de ruido ni control de ganancia: deforman la nota y el ataque. */
const AUDIO_SIN_PROCESAR: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }

export interface Captura {
  frecuenciaMuestreo: number
  /** Para el micrófono y libera el audio; se puede llamar más de una vez. */
  detener(): Promise<void>
}

/** Código del fallo, no un texto para la persona: la pantalla lo traduce con sus textos (U7). */
export type MotivoFallo = 'sinMicrofono' | 'permisoDenegado' | 'noCompatible' | 'otro'

export class ErrorCaptura extends Error {
  readonly motivo: MotivoFallo

  constructor(motivo: MotivoFallo, options?: ErrorOptions) {
    super(motivo, options)
    this.name = 'ErrorCaptura'
    this.motivo = motivo
  }
}

/** Lo que la captura usa del navegador; se inyecta para probarla sin micrófono. */
export interface EntornoAudio {
  compatible(): boolean
  pedirMicrofono(restricciones: MediaStreamConstraints): Promise<MediaStream>
  crearContexto(): AudioContext
  crearNodo(contexto: AudioContext, nombre: string): AudioWorkletNode
}

export const entornoNavegador: EntornoAudio = {
  compatible: () =>
    Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioContext !== 'undefined' && typeof AudioWorkletNode !== 'undefined',
  pedirMicrofono: (restricciones) => navigator.mediaDevices.getUserMedia(restricciones),
  crearContexto: () => new AudioContext(),
  crearNodo: (contexto, nombre) => new AudioWorkletNode(contexto, nombre, { numberOfOutputs: 0 }),
}

export function motivoDe(error: unknown): MotivoFallo {
  if (!(error instanceof DOMException)) return 'otro'
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'permisoDenegado'
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return 'sinMicrofono'
  return 'otro'
}

function pararFlujo(flujo: MediaStream): void {
  flujo.getTracks().forEach((pista) => pista.stop())
}

async function pedirFlujo(entorno: EntornoAudio): Promise<MediaStream> {
  try {
    return await entorno.pedirMicrofono({ audio: AUDIO_SIN_PROCESAR })
  } catch (error) {
    throw new ErrorCaptura(motivoDe(error), { cause: error })
  }
}

async function conectar(
  entorno: EntornoAudio,
  flujo: MediaStream,
  contexto: AudioContext,
  alBloque: (bloque: Float32Array) => void,
): Promise<AudioWorkletNode> {
  await contexto.audioWorklet.addModule(urlProcesador)
  const nodo = entorno.crearNodo(contexto, NOMBRE_PROCESADOR)
  nodo.port.onmessage = (evento: MessageEvent<Float32Array>) => alBloque(evento.data)
  contexto.createMediaStreamSource(flujo).connect(nodo)
  await contexto.resume()
  return nodo
}

/**
 * Pide el micrófono, arranca el AudioWorklet (`procesador.worklet.ts`) y entrega cada bloque de audio a `alBloque`.
 * Lanza `ErrorCaptura` si no hay micrófono, permiso o soporte; si falla a medias, suelta el micrófono.
 */
export async function iniciarCaptura(
  alBloque: (bloque: Float32Array) => void,
  entorno: EntornoAudio = entornoNavegador,
): Promise<Captura> {
  if (!entorno.compatible()) throw new ErrorCaptura('noCompatible')
  const flujo = await pedirFlujo(entorno)
  let contexto: AudioContext | undefined
  try {
    const abierto = entorno.crearContexto()
    contexto = abierto
    const nodo = await conectar(entorno, flujo, abierto, alBloque)
    let detenida = false
    return {
      frecuenciaMuestreo: abierto.sampleRate,
      async detener() {
        if (detenida) return
        detenida = true
        // Primero el micrófono: aunque lo demás falle, deja de escuchar.
        pararFlujo(flujo)
        nodo.port.onmessage = null
        nodo.disconnect()
        await abierto.close()
      },
    }
  } catch (error) {
    pararFlujo(flujo)
    await contexto?.close().catch(() => {})
    throw new ErrorCaptura('otro', { cause: error })
  }
}
