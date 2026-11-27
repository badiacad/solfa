import { PitchDetector } from 'pitchy'

/**
 * Módulo propio de detección de tono (S4): envuelve `pitchy` (algoritmo MPM) para poder cambiar la librería sin
 * tocar el resto. Trabaja por ventanas de muestras; el AudioWorklet le pasa cada ventana del micrófono.
 */

/**
 * 4096 muestras son ~85 ms a 48 kHz (~93 ms a 44,1 kHz): caben 3,5 periodos del Mi grave del bajo (41 Hz),
 * lo que MPM necesita para no confundir la octava, y 7 del Mi grave de la guitarra (82 Hz).
 */
export const TAMANO_VENTANA = 4096
/** Claridad mínima (0–1) para dar una altura por buena. */
export const CLARIDAD_MINIMA = 0.9
/** Por debajo de este volumen se considera silencio. */
export const VOLUMEN_MINIMO_DB = -45
/** Rango útil: algo por debajo del Mi grave del bajo y por encima del traste 24 de la guitarra. */
export const HZ_MINIMO = 35
export const HZ_MAXIMO = 1400

export interface Tono {
  hz: number
  claridad: number
}

export type DetectorTono = (ventana: Float32Array, frecuenciaMuestreo: number) => Tono | null

/** Lo único que este módulo necesita de la librería de tono: [Hz, claridad] de una ventana. */
export type BuscarAltura = (ventana: Float32Array, frecuenciaMuestreo: number) => [number, number]

/** Implementación con `pitchy` (MPM). */
export function alturaConPitchy(tamano: number): BuscarAltura {
  const detector = PitchDetector.forFloat32Array(tamano)
  // pitchy convierte `minVolumeDecibels` con 10^(dB/10) (potencia) y lo compara con la amplitud RMS;
  // para que -45 dB signifiquen -45 dB de amplitud se fija el valor absoluto con 10^(dB/20).
  detector.minVolumeAbsolute = 10 ** (VOLUMEN_MINIMO_DB / 20)
  return (ventana, frecuenciaMuestreo) => detector.findPitch(ventana, frecuenciaMuestreo)
}

function esAlturaValida(hz: number, claridad: number): boolean {
  return Number.isFinite(hz) && claridad >= CLARIDAD_MINIMA && hz >= HZ_MINIMO && hz <= HZ_MAXIMO
}

/**
 * Crea un detector para ventanas de `tamano` muestras; devuelve `null` si no hay una altura clara.
 * La librería se inyecta (por defecto, pitchy) para poder cambiarla o simularla.
 */
export function crearDetectorTono(tamano: number = TAMANO_VENTANA, buscarAltura: BuscarAltura = alturaConPitchy(tamano)): DetectorTono {
  return (ventana, frecuenciaMuestreo) => {
    if (ventana.length !== tamano) throw new RangeError(`La ventana debe tener ${tamano} muestras y tiene ${ventana.length}`)
    const [hz, claridad] = buscarAltura(ventana, frecuenciaMuestreo)
    return esAlturaValida(hz, claridad) ? { hz, claridad } : null
  }
}
