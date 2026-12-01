import { VOLUMEN_MINIMO_DB } from '../audio/pitch/tono.ts'
import { midiDeFrecuencia } from '../evaluacion/nota.ts'

/**
 * Escucha de la vista de juego: convierte ataques (aubio) y lecturas de altura (pitchy) en notas oídas.
 * Una nota oída es un ataque seguido de una altura estable: así una nota que sigue sonando no cuenta dos veces y
 * dos notas iguales seguidas sí cuentan (cada una tiene su ataque).
 *
 * Decisión propia (R-NOTA no fija cómo se oye una nota en directo): tras el ataque se ignoran las lecturas cuya
 * ventana aún incluye sonido de antes del ataque, y la altura vale cuando dos lecturas seguidas dan el mismo
 * semitono. Si no se fija en `ESPERA_ALTURA_S`, el ataque no da nota (un golpe, un ruido).
 *
 * V1.31: una cuerda pulsada muy fuerte vibra con altibajos que aubio toma por ataques nuevos. Por eso, mientras la
 * última nota oída sigue sonando, otro ataque con la misma altura solo cuenta si el volumen sube al menos
 * `SUBIDA_REPETICION_DB` respecto a justo antes del ataque (una pulsación nueva sube; un altibajo, no).
 */

/** Lecturas seguidas con el mismo semitono para dar la altura por buena. */
export const LECTURAS_ESTABLES = 2
/** Tiempo máximo tras el ataque para fijar la altura. */
export const ESPERA_ALTURA_S = 0.4
/** Subida de volumen que necesita una nota repetida mientras la anterior sigue sonando (valor inicial, V1.31). */
export const SUBIDA_REPETICION_DB = 6
/** Tramo de antes del ataque con el que se compara esa subida. */
export const TRAMO_PREVIO_S = 0.03
/**
 * Cuánto volumen reciente se guarda: el tramo previo más lo que tarda aubio en avisar de un ataque. Ese retraso no
 * está medido (unas pocas ventanas de 1024 muestras, ~0,1 s): 0,5 s deja margen de sobra y son ~95 bloques.
 */
const HISTORIAL_NIVEL_S = 0.5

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
  /** Volumen (dB) del bloque de audio que acaba en `finS`. Sin estos datos no se filtran las repeticiones. */
  nivel(db: number, finS: number): void
}

interface Pendiente {
  instanteS: number
  midi?: number
  iguales: number
  /** Volumen máximo justo antes del ataque y desde el ataque (dB). */
  previoDb?: number
  despuesDb?: number
}

interface Nivel {
  db: number
  finS: number
}

function maximo(actual: number | undefined, db: number): number {
  return actual === undefined ? db : Math.max(actual, db)
}

/** Altibajo de una nota que sigue sonando: misma altura y sin la subida de una pulsación nueva. */
function esAltibajo(pendiente: Pendiente, midi: number, sonando: number | null): boolean {
  const { previoDb, despuesDb } = pendiente
  if (sonando !== midi || previoDb === undefined || despuesDb === undefined) return false
  // Sin volumen previo medible (silencio absoluto) cualquier sonido es una subida.
  if (!Number.isFinite(previoDb)) return false
  return despuesDb - previoDb < SUBIDA_REPETICION_DB
}

/** Suma un bloque de volumen al tramo de antes o de después del ataque pendiente. */
function anotarNivel(pendiente: Pendiente, { db, finS }: Nivel) {
  if (finS > pendiente.instanteS) {
    pendiente.despuesDb = maximo(pendiente.despuesDb, db)
  } else if (finS > pendiente.instanteS - TRAMO_PREVIO_S) {
    pendiente.previoDb = maximo(pendiente.previoDb, db)
  }
}

/** `duracionVentanaS`: duración de la ventana de altura; sus lecturas solo valen si empiezan tras el ataque. */
export function crearEscucha(duracionVentanaS: number, alOir: (nota: NotaOida) => void): Escucha {
  let pendiente: Pendiente | null = null
  /** Altura de la última nota oída mientras siga sonando; `null` tras un silencio. */
  let sonando: number | null = null
  const niveles: Nivel[] = []

  return {
    ataque(instanteS) {
      if (!Number.isFinite(instanteS)) return
      // Un ataque nuevo sustituye al anterior si este aún no tenía altura. aubio avisa con retraso, así que el
      // volumen de antes y de después del ataque puede estar ya en el historial.
      const nuevo: Pendiente = { instanteS, iguales: 0 }
      niveles.forEach((nivel) => anotarNivel(nuevo, nivel))
      pendiente = nuevo
    },
    nivel(db, finS) {
      // NaN y +Infinity no son volúmenes; −Infinity es silencio absoluto (un bloque de ceros) y vale como silencio.
      if (Number.isNaN(db) || db === Infinity || !Number.isFinite(finS)) return
      if (db < VOLUMEN_MINIMO_DB) sonando = null
      // El reloj de audio solo avanza; si retrocede (otro AudioContext), lo guardado ya no sirve.
      const ultimo = niveles.at(-1)
      if (ultimo && finS < ultimo.finS) niveles.length = 0
      niveles.push({ db, finS })
      const limiteS = finS - HISTORIAL_NIVEL_S
      while ((niveles[0]?.finS ?? limiteS) < limiteS) niveles.shift()
      if (pendiente) anotarNivel(pendiente, { db, finS })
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
      if (!esAltibajo(pendiente, midi, sonando)) alOir({ midi, instanteS: pendiente.instanteS })
      sonando = midi
      pendiente = null
    },
  }
}
