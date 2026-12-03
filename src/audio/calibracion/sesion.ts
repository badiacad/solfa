import { TAMANO_BLOQUE } from '../bloque.ts'
import { crearDetectorAtaques, type CrearOnset, type DetectorAtaques } from '../onset/ataques.ts'
import { calcularCalibracion, emparejar, instantesDeClics, MS_POR_S, RETARDO_MAXIMO_MS, type ResultadoCalibracion } from './calibracion.ts'

/**
 * Una calibración en marcha (R-CAL-3): programa los 8 clics, escucha los bloques del micrófono, detecta cada
 * palmada con aubio y la pone en el reloj del AudioContext, el mismo de los clics. Al terminar da el resultado.
 */

/**
 * Decisión propia (R-CAL-3 no fija el tempo): 120 ppm, un clic cada 0,5 s. Es un pulso cómodo y la ventana de
 * 500 ms para emparejar una palmada con su clic no se cruza con la del clic siguiente.
 */
export const PPM_CALIBRACION = 120
/** Tiempo antes del primer clic, para prepararse. */
export const PREPARACION_S = 1.5


/** Lo que la sesión usa de la captura: su reloj y su metrónomo. */
export interface RelojMetronomo {
  ahoraS(): number
  sonarClics(instantesS: readonly number[]): () => void
}

export interface ProgresoCalibracion {
  /** Clics que ya han sonado (0 a 8). */
  clicsSonados: number
  /** Palmadas que ya tienen su clic. */
  recogidas: number
  terminada: boolean
}

export interface SesionCalibracion {
  readonly clicsS: readonly number[]
  /** Bloque del micrófono con el instante de su primera muestra en el reloj del AudioContext. */
  anadir(bloque: Float32Array, inicioS: number): void
  progreso(): ProgresoCalibracion
  resultado(): ResultadoCalibracion
  /** Para los clics que faltan (al repetir o salir a mitad). */
  cancelar(): void
}

/** Crea la sesión y programa ya sus 8 clics: el metrónomo empieza a sonar tras la preparación. */
export async function crearSesionCalibracion(
  reloj: RelojMetronomo,
  frecuenciaMuestreo: number,
  crearOnset?: CrearOnset,
): Promise<SesionCalibracion> {
  const detector: DetectorAtaques = await crearDetectorAtaques(frecuenciaMuestreo, crearOnset)
  const clicsS = instantesDeClics(reloj.ahoraS() + PREPARACION_S, PPM_CALIBRACION)
  const finS = clicsS.at(-1)! + RETARDO_MAXIMO_MS / MS_POR_S
  const cancelarClics = reloj.sonarClics(clicsS)

  const ataquesS: number[] = []
  let procesadasS = 0
  return {
    clicsS,
    anadir(bloque, inicioS) {
      // Terminada la sesión no se recoge nada más: la lista de ataques no crece aunque la captura siga abierta.
      if (inicioS >= finS) return
      if (bloque.length !== TAMANO_BLOQUE) throw new RangeError(`El bloque debe tener ${TAMANO_BLOQUE} muestras y tiene ${bloque.length}`)
      const instante = detector.procesar(bloque)
      // aubio cuenta el instante desde el primer bloque; se pasa al reloj del AudioContext con el de este bloque,
      // así un bloque perdido no desplaza los ataques siguientes.
      if (instante !== null) ataquesS.push(inicioS + (instante - procesadasS))
      procesadasS += TAMANO_BLOQUE / frecuenciaMuestreo
    },
    progreso() {
      const ahora = reloj.ahoraS()
      return {
        clicsSonados: clicsS.filter((clic) => clic <= ahora).length,
        recogidas: emparejar(clicsS, ataquesS).length,
        terminada: ahora >= finS,
      }
    },
    resultado: () => calcularCalibracion(clicsS, ataquesS),
    cancelar: cancelarClics,
  }
}
