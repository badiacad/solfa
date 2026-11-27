import { midiDeFrecuencia } from '../evaluacion/nota.ts'

/**
 * Escucha de la vista de juego: convierte ataques (aubio) y lecturas de altura (pitchy) en notas oídas.
 * Una nota oída es un ataque seguido de una altura estable: así una nota que sigue sonando no cuenta dos veces y
 * dos notas iguales seguidas sí cuentan (cada una tiene su ataque).
 *
 * Decisión propia (R-NOTA no fija cómo se oye una nota en directo): tras el ataque se ignoran las lecturas cuya
 * ventana aún incluye sonido de antes del ataque, y la altura vale cuando dos lecturas seguidas dan el mismo
 * semitono. Si no se fija en `ESPERA_ALTURA_S`, el ataque no da nota (un golpe, un ruido).
 */

/** Lecturas seguidas con el mismo semitono para dar la altura por buena. */
export const LECTURAS_ESTABLES = 2
/** Tiempo máximo tras el ataque para fijar la altura. */
export const ESPERA_ALTURA_S = 0.4

export interface NotaOida {
  /** Semitono MIDI redondeado (R-NOTA-1). */
  midi: number
  /** Instante del ataque, en el reloj del AudioContext. */
  instanteS: number
}

export interface Escucha {
  /** Un ataque detectado en ese instante. */
  ataque(instanteS: number): void
  /** Una lectura de altura (o `null` si no hay nota clara) de la ventana que acaba en `finS`. */
  altura(hz: number | null, finS: number): void
}

interface Pendiente {
  instanteS: number
  midi?: number
  iguales: number
}

/** `duracionVentanaS`: duración de la ventana de altura; sus lecturas solo valen si empiezan tras el ataque. */
export function crearEscucha(duracionVentanaS: number, alOir: (nota: NotaOida) => void): Escucha {
  let pendiente: Pendiente | null = null
  return {
    ataque(instanteS) {
      if (!Number.isFinite(instanteS)) return
      // Un ataque nuevo sustituye al anterior si este aún no tenía altura.
      pendiente = { instanteS, iguales: 0 }
    },
    altura(hz, finS) {
      if (!pendiente || !Number.isFinite(finS)) return
      if (finS - pendiente.instanteS > ESPERA_ALTURA_S + duracionVentanaS) {
        pendiente = null
        return
      }
      if (finS - duracionVentanaS < pendiente.instanteS) return
      const alturaMidi = hz === null ? null : midiDeFrecuencia(hz)
      if (alturaMidi === null) {
        pendiente.iguales = 0
        return
      }
      const midi = Math.round(alturaMidi)
      pendiente.iguales = midi === pendiente.midi ? pendiente.iguales + 1 : 1
      pendiente.midi = midi
      if (pendiente.iguales < LECTURAS_ESTABLES) return
      alOir({ midi, instanteS: pendiente.instanteS })
      pendiente = null
    },
  }
}
