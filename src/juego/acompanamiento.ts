import { PORCENTAJE } from '../comun/numeros.ts'
import type { ControlSonido, EstadoSonido } from '../notation/sonido.ts'

/**
 * Acompañamiento de una obra en la vista de juego (V4.8b2, V4-D8: la vista de juego es el reloj). En cada fotograma
 * traduce el reloj de la partida a órdenes del reproductor (arrancar, pausar, parar, ir al pulso y velocidad). Es
 * solo sonido: no toca la evaluación ni la calibración (R-CAL).
 */

/** El reloj de la partida en un fotograma. */
export interface RelojJuego {
  /** Pulso de la pista, en negras desde el principio (como la lista de notas); `null` si la partida no está en marcha. */
  pulso: number | null
  /** Si la pista avanza: no lo hace en pausa ni, en práctica, mientras espera tu nota. */
  avanza: boolean
  /** Tempo de la partida respecto al de la obra: 1 en actuación; en práctica, el porcentaje elegido entre 100. */
  velocidad: number
  /** La partida ha terminado (o se está guardando). */
  fin: boolean
}

export interface ControladorAcompanamiento {
  /** Cada estado que avisa el reproductor (`undefined` mientras no se puede preparar). */
  alCambiarEstado: (estado: EstadoSonido | undefined) => void
  /** Cada fotograma: compara el reloj con el estado del reproductor y da la orden que falte. */
  actualizar: (reloj: RelojJuego) => void
}

/** Lo común del estado de una partida, en un fotograma. */
export interface Partida {
  /** Con el micrófono abierto y la pista en marcha (fase `tocando`). */
  tocando: boolean
  /** Guardando el intento o ya terminada. */
  terminada: boolean
  /** Posición de la pista en pulsos; `null` si aún no hay pista. */
  posicion: number | null
}

/** En actuación el tempo es siempre el de la obra (R-PUNT). */
const VELOCIDAD_OBRA = 1

/** Actuación: la pista no se para, y el acompañamiento tampoco. */
export function relojDeActuacion({ tocando, terminada, posicion }: Partida): RelojJuego {
  return { pulso: tocando ? posicion : null, avanza: tocando, velocidad: VELOCIDAD_OBRA, fin: terminada }
}

export interface PartidaPractica extends Partida {
  pausado: boolean
  tempoPorcentaje: number
  /** Inicio (pulsos) de la nota que se espera; `null` si ya no queda ninguna. */
  inicioEsperada: number | null
}

/** Práctica (R-PRAC-1): la pista se para en la nota esperada hasta que suena; el acompañamiento, igual, y en la pausa. */
export function relojDePractica({ tocando, terminada, posicion, pausado, tempoPorcentaje, inicioEsperada }: PartidaPractica): RelojJuego {
  const esperando = posicion !== null && inicioEsperada !== null && posicion >= inicioEsperada
  return { pulso: tocando ? posicion : null, avanza: tocando && !pausado && !esperando, velocidad: tempoPorcentaje / PORCENTAJE, fin: terminada }
}

/** El acompañamiento empieza con la obra, no en los pulsos de preparación (antes del pulso 0 no hay nada que sonar). */
const PULSO_INICIO_OBRA = 0

type Orden = 'preparar' | 'cancelar' | 'sonar' | 'alinear' | 'pausar' | 'parar'

/**
 * El reproductor avisa de su estado más tarde de lo que se le ordena (el sintetizador va en un worker). Por eso cada
 * orden se da una sola vez por estado avisado: hasta que el estado cambia no se repite (salvo `alinear`, que es otra).
 * - `inactivo`: se prepara (descarga y arranca el sintetizador) en cuanto se abre la vista, para que esté listo al empezar.
 * - `cargando`: si aún no toca sonar, se cancela el sonar al estar listo (`parar`); quedará `parado`.
 * - `parado`: si toca sonar, se lleva al pulso de la pista y se reproduce.
 * - `sonando`: al empezar a sonar se lleva otra vez al pulso de la pista (lo que tardó en arrancar no lo desfasa); si
 *   la pista se para (pausa o espera), se pausa; al terminar, se para.
 */
export function crearControladorAcompanamiento(reproductor: ControlSonido): ControladorAcompanamiento {
  let estado: EstadoSonido | undefined
  let dada: Orden | null = null
  let velocidadAplicada: number | null = null

  const dar = (orden: Orden, accion: () => void) => {
    if (dada === orden) return
    dada = orden
    accion()
  }

  const aplicarVelocidad = (velocidad: number) => {
    if (velocidad === velocidadAplicada || !Number.isFinite(velocidad) || velocidad <= 0) return
    velocidadAplicada = velocidad
    reproductor.velocidad(velocidad)
  }

  return {
    alCambiarEstado: (nuevo) => {
      if (nuevo === estado) return
      estado = nuevo
      dada = null
    },
    actualizar: (reloj) => {
      aplicarVelocidad(reloj.velocidad)
      const { pulso } = reloj
      const tocaSonar = !reloj.fin && reloj.avanza && pulso !== null && pulso >= PULSO_INICIO_OBRA
      switch (estado) {
        case 'inactivo':
          if (!reloj.fin) dar('preparar', reproductor.alternar)
          return
        case 'cargando':
          if (!tocaSonar) dar('cancelar', reproductor.parar)
          return
        case 'parado':
          if (tocaSonar) {
            dar('sonar', () => {
              reproductor.irAPulso(pulso)
              reproductor.alternar()
            })
          }
          return
        case 'sonando':
          if (reloj.fin) dar('parar', reproductor.parar)
          else if (!tocaSonar) dar('pausar', reproductor.alternar)
          else dar('alinear', () => reproductor.irAPulso(pulso))
          return
        default:
          // Sin preparar todavía (`undefined`) o con error: nada que ordenar; se toca en silencio.
          return
      }
    },
  }
}
