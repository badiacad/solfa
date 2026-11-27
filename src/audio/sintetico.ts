/**
 * Sonidos de guitarra generados para los tests de audio (S11.1). Imitan lo esencial de una cuerda pulsada:
 * fundamental con armónicos que se apagan, ataque rápido y caída exponencial. No sustituyen la prueba con la
 * guitarra real, que se hace en la app (prueba de sonido y calibración).
 */

export const FRECUENCIA_MUESTREO = 48_000

const ARMONICOS = 6
const ATAQUE_S = 0.005
const CAIDA_POR_SEGUNDO = 3
const DURACION_PALMADA_S = 0.012
const DOS_PI = 2 * Math.PI

export interface NotaSintetica {
  hz: number
  inicioS: number
  duracionS: number
  amplitud?: number
}

export interface Palmada {
  inicioS: number
  amplitud?: number
}

export interface OpcionesSenal {
  duracionS: number
  notas?: readonly NotaSintetica[]
  palmadas?: readonly Palmada[]
  /** Amplitud del ruido de fondo (0 = silencio). */
  ruido?: number
  semilla?: number
  frecuenciaMuestreo?: number
}

/** Generador pseudoaleatorio con semilla (mulberry32): los tests dan siempre el mismo resultado. */
function aleatorio(semilla: number): () => number {
  let estado = semilla >>> 0
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let x = estado
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296
  }
}

function sumarNota(senal: Float32Array, nota: NotaSintetica, frecuencia: number): void {
  const desde = Math.round(nota.inicioS * frecuencia)
  const hasta = Math.min(senal.length, Math.round((nota.inicioS + nota.duracionS) * frecuencia))
  const amplitud = nota.amplitud ?? 0.5
  for (let i = desde; i < hasta; i += 1) {
    const t = (i - desde) / frecuencia
    const envolvente = Math.min(1, t / ATAQUE_S) * Math.exp(-CAIDA_POR_SEGUNDO * t)
    let muestra = 0
    for (let armonico = 1; armonico <= ARMONICOS; armonico += 1) {
      muestra += Math.sin(DOS_PI * nota.hz * armonico * t) / armonico
    }
    senal[i] = (senal[i] ?? 0) + amplitud * envolvente * muestra
  }
}

function sumarPalmada(senal: Float32Array, palmada: Palmada, frecuencia: number, azar: () => number): void {
  const desde = Math.round(palmada.inicioS * frecuencia)
  const hasta = Math.min(senal.length, desde + Math.round(DURACION_PALMADA_S * frecuencia))
  const amplitud = palmada.amplitud ?? 0.8
  for (let i = desde; i < hasta; i += 1) {
    const caida = 1 - (i - desde) / (hasta - desde)
    senal[i] = (senal[i] ?? 0) + amplitud * caida * (azar() * 2 - 1)
  }
}

/** Genera la señal mono con las notas, las palmadas y el ruido pedidos. */
export function generarSenal({
  duracionS,
  notas = [],
  palmadas = [],
  ruido = 0,
  semilla = 1,
  frecuenciaMuestreo = FRECUENCIA_MUESTREO,
}: OpcionesSenal): Float32Array {
  const senal = new Float32Array(Math.round(duracionS * frecuenciaMuestreo))
  const azar = aleatorio(semilla)
  for (const nota of notas) sumarNota(senal, nota, frecuenciaMuestreo)
  for (const palmada of palmadas) sumarPalmada(senal, palmada, frecuenciaMuestreo, azar)
  if (ruido > 0) for (let i = 0; i < senal.length; i += 1) senal[i] = (senal[i] ?? 0) + ruido * (azar() * 2 - 1)
  return senal
}

/** Frecuencia (Hz) de una nota MIDI con La4 = 440 Hz. */
export function hzDeMidi(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}
