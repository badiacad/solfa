import { decibeliosDe, TAMANO_BLOQUE } from '../audio/bloque.ts'
import { crearDetectorAtaques, type CrearOnset } from '../audio/onset/ataques.ts'
import { crearSeguidorTono } from '../audio/pitch/seguidor.ts'
import { TAMANO_VENTANA, type DetectorTono } from '../audio/pitch/tono.ts'
import { crearEscucha, type NotaOida } from './escucha.ts'

/**
 * Oyente de la vista de juego: recibe los bloques del micrófono (con su instante en el reloj del AudioContext),
 * los pasa al detector de ataques (aubio) y al de altura (pitchy) y entrega cada nota oída (ver `escucha.ts`).
 */
export interface Oyente {
  anadir(bloque: Float32Array, inicioS: number): void
}

export async function crearOyente(
  frecuenciaMuestreo: number,
  alOir: (nota: NotaOida) => void,
  dependencias: { crearOnset?: CrearOnset; detectarTono?: DetectorTono } = {},
): Promise<Oyente> {
  const ataques = await crearDetectorAtaques(frecuenciaMuestreo, dependencias.crearOnset)
  const escucha = crearEscucha(TAMANO_VENTANA / frecuenciaMuestreo, alOir)
  const duracionBloqueS = TAMANO_BLOQUE / frecuenciaMuestreo
  let finBloqueS = 0
  const seguidor = crearSeguidorTono(frecuenciaMuestreo, (tono) => escucha.altura(tono?.hz ?? null, finBloqueS), dependencias.detectarTono)
  let procesadasS = 0
  return {
    anadir(bloque, inicioS) {
      if (bloque.length !== TAMANO_BLOQUE) throw new RangeError(`El bloque debe tener ${TAMANO_BLOQUE} muestras y tiene ${bloque.length}`)
      const instante = ataques.procesar(bloque)
      // Como en la calibración: el instante de aubio cuenta desde el primer bloque; se pasa al reloj de audio.
      if (instante !== null) escucha.ataque(inicioS + (instante - procesadasS))
      procesadasS += duracionBloqueS
      // El seguidor lee la altura dentro de `anadir` (síncrono): esa lectura es la de la ventana que acaba aquí.
      finBloqueS = inicioS + duracionBloqueS
      escucha.nivel(decibeliosDe(bloque), finBloqueS)
      seguidor.anadir(bloque)
    },
  }
}
