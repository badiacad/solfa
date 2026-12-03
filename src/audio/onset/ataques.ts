import aubio from 'aubiojs'
import { TAMANO_BLOQUE } from '../bloque.ts'

/**
 * Módulo propio de detección de ataques (S5, S5.1): envuelve el `Onset` de aubio (`aubiojs`) para poder cambiar
 * la librería sin tocar el resto. Recibe el audio en bloques de `salto` muestras y avisa de cada ataque con su
 * instante, contado desde el primer bloque.
 */

/** Ventana de análisis y salto: 1024/256 a 48 kHz dan ~5 ms de resolución, de sobra para R-RITMO (≥ 40 ms). */
export const VENTANA_ATAQUES = 1024
export const SALTO_ATAQUES = TAMANO_BLOQUE
/** Silencio por debajo del cual aubio no busca ataques (dB, valor de aubio por defecto: −70). */
export const SILENCIO_DB = -60

export interface DetectorAtaques {
  /** Bloque de `salto` muestras; devuelve el instante del ataque en segundos si en este bloque hubo uno. */
  procesar(bloque: Float32Array): number | null
}

/** Lo que este módulo necesita de la librería: el `Onset` de aubio. */
export interface OnsetLibreria {
  do(bloque: Float32Array): number
  getLastS(): number
  setSilence(silencio: number): number
}

export type CrearOnset = (ventana: number, salto: number, frecuenciaMuestreo: number) => Promise<OnsetLibreria>

/** Método de aubio para detectar ataques: "default" es HFC (contenido en altas frecuencias), bueno en cuerda pulsada. */
export const METODO_ATAQUES = 'default'

/**
 * Constructor real del `Onset` de aubiojs 0.2.1: pide el método primero (como `Pitch`), aunque sus tipos
 * (`index.d.ts`) digan que son 3 parámetros. Comprobado al ejecutar: con 3 lanza `BindingError`.
 */
type ConstructorOnset = new (metodo: string, ventana: number, salto: number, frecuenciaMuestreo: number) => OnsetLibreria

/** Implementación con aubio (WebAssembly incrustado en `aubiojs`). */
export const onsetConAubio: CrearOnset = async (ventana, salto, frecuenciaMuestreo) => {
  const { Onset } = await aubio()
  const OnsetReal = Onset as unknown as ConstructorOnset
  return new OnsetReal(METODO_ATAQUES, ventana, salto, frecuenciaMuestreo)
}

/**
 * Crea un detector de ataques; la librería se inyecta (por defecto, aubio) para poder cambiarla o simularla.
 * Los instantes se cuentan desde el primer bloque de este detector: se crea uno nuevo por ejercicio o calibración.
 */
export async function crearDetectorAtaques(
  frecuenciaMuestreo: number,
  crearOnset: CrearOnset = onsetConAubio,
): Promise<DetectorAtaques> {
  const onset = await crearOnset(VENTANA_ATAQUES, SALTO_ATAQUES, frecuenciaMuestreo)
  onset.setSilence(SILENCIO_DB)
  // aubio marca siempre un ataque al empezar (instante 0) aunque no suene nada: se descarta lo que caiga en la
  // primera ventana. La captura empieza antes de la primera nota, así que no se pierde ninguna real.
  const primeraVentanaS = VENTANA_ATAQUES / frecuenciaMuestreo
  return {
    procesar(bloque) {
      if (bloque.length !== SALTO_ATAQUES) throw new RangeError(`El bloque debe tener ${SALTO_ATAQUES} muestras y tiene ${bloque.length}`)
      if (!onset.do(bloque)) return null
      const instante = onset.getLastS()
      return instante < primeraVentanaS ? null : instante
    },
  }
}

/** Analiza una señal entera (el último bloque incompleto se ignora) y devuelve los instantes de sus ataques en segundos (pruebas y calibración). */
export async function detectarAtaques(senal: Float32Array, frecuenciaMuestreo: number, crearOnset?: CrearOnset): Promise<number[]> {
  const detector = await crearDetectorAtaques(frecuenciaMuestreo, crearOnset)
  const ataques: number[] = []
  for (let desde = 0; desde + SALTO_ATAQUES <= senal.length; desde += SALTO_ATAQUES) {
    const instante = detector.procesar(senal.subarray(desde, desde + SALTO_ATAQUES))
    if (instante !== null) ataques.push(instante)
  }
  return ataques
}
