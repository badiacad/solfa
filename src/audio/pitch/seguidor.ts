import { TAMANO_BLOQUE } from '../bloque.ts'
import { crearDetectorTono, TAMANO_VENTANA, type DetectorTono, type Tono } from './tono.ts'

/**
 * Sigue la altura del audio en directo: guarda las últimas `TAMANO_VENTANA` muestras de los bloques de la captura
 * y analiza esa ventana cada `BLOQUES_POR_LECTURA` bloques (~21 ms a 48 kHz), sin esperar a una ventana nueva.
 * La ventana se reutiliza: el detector debe ser síncrono y no guardarla.
 */
export const BLOQUES_POR_LECTURA = 4

export interface SeguidorTono {
  anadir(bloque: Float32Array): void
}

export function crearSeguidorTono(
  frecuenciaMuestreo: number,
  alLeer: (tono: Tono | null) => void,
  detectar: DetectorTono = crearDetectorTono(),
): SeguidorTono {
  const ventana = new Float32Array(TAMANO_VENTANA)
  let recibidas = 0
  let bloques = 0
  return {
    anadir(bloque) {
      if (bloque.length !== TAMANO_BLOQUE) throw new RangeError(`El bloque debe tener ${TAMANO_BLOQUE} muestras y tiene ${bloque.length}`)
      ventana.copyWithin(0, TAMANO_BLOQUE)
      ventana.set(bloque, TAMANO_VENTANA - TAMANO_BLOQUE)
      recibidas = Math.min(TAMANO_VENTANA, recibidas + TAMANO_BLOQUE)
      bloques += 1
      if (recibidas < TAMANO_VENTANA || bloques % BLOQUES_POR_LECTURA !== 0) return
      alLeer(detectar(ventana, frecuenciaMuestreo))
    },
  }
}
