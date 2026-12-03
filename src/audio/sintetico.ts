/**
 * Sonidos de guitarra generados para los tests de audio (S11.1). Imitan lo esencial de una cuerda pulsada:
 * fundamental con armónicos que se apagan, ataque rápido y caída exponencial. No sustituyen la prueba con la
 * guitarra real, que se hace en la app (prueba de sonido y calibración).
 */

export const FRECUENCIA_MUESTREO = 48_000

const ARMONICOS = 6
const ATAQUE_S = 0.005
const AMPLITUD_NOTA_POR_DEFECTO = 0.5
const AMPLITUD_PALMADA_POR_DEFECTO = 0.8
const MIDI_LA4 = 69
const HZ_LA4 = 440
const SEMITONOS_POR_OCTAVA = 12
const CAIDA_POR_SEGUNDO = 3
const DURACION_PALMADA_S = 0.012
const DOS_PI = 2 * Math.PI

export interface NotaSintetica {
  hz: number
  inicioS: number
  duracionS: number
  amplitud?: number
  /** Peso de cada armónico (el primero es la fundamental); por defecto 1, 1/2, 1/3… */
  pesosArmonicos?: readonly number[]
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

const PESOS_POR_DEFECTO = Array.from({ length: ARMONICOS }, (_, i) => 1 / (i + 1))

function sumarMuestra(senal: Float32Array, i: number, valor: number): void {
  senal[i] = (senal[i] ?? 0) + valor
}

function bipolar(azar: () => number): number {
  return azar() * 2 - 1
}

function validarInicio(inicioS: number): void {
  if (!(inicioS >= 0)) throw new RangeError(`El inicio debe ser ≥ 0 s y es ${inicioS}`)
}

function sumarNota(senal: Float32Array, nota: NotaSintetica, frecuencia: number): void {
  validarInicio(nota.inicioS)
  const desde = Math.round(nota.inicioS * frecuencia)
  const hasta = Math.min(senal.length, Math.round((nota.inicioS + nota.duracionS) * frecuencia))
  const amplitud = nota.amplitud ?? AMPLITUD_NOTA_POR_DEFECTO
  const pesos = nota.pesosArmonicos ?? PESOS_POR_DEFECTO
  for (let i = desde; i < hasta; i += 1) {
    const t = (i - desde) / frecuencia
    const envolvente = Math.min(1, t / ATAQUE_S) * Math.exp(-CAIDA_POR_SEGUNDO * t)
    const muestra = pesos.reduce((suma, peso, n) => suma + peso * Math.sin(DOS_PI * nota.hz * (n + 1) * t), 0)
    sumarMuestra(senal, i, amplitud * envolvente * muestra)
  }
}

function sumarPalmada(senal: Float32Array, palmada: Palmada, frecuencia: number, azar: () => number): void {
  validarInicio(palmada.inicioS)
  const desde = Math.round(palmada.inicioS * frecuencia)
  const hasta = Math.min(senal.length, desde + Math.round(DURACION_PALMADA_S * frecuencia))
  const amplitud = palmada.amplitud ?? AMPLITUD_PALMADA_POR_DEFECTO
  for (let i = desde; i < hasta; i += 1) {
    const caida = 1 - (i - desde) / (hasta - desde)
    sumarMuestra(senal, i, amplitud * caida * bipolar(azar))
  }
}

function sumarRuido(senal: Float32Array, ruido: number, azar: () => number): void {
  for (let i = 0; i < senal.length; i += 1) sumarMuestra(senal, i, ruido * bipolar(azar))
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
  if (ruido > 0) sumarRuido(senal, ruido, azar)
  return senal
}

/** Frecuencia (Hz) de una nota MIDI con La4 = 440 Hz. */
export function hzDeMidi(midi: number): number {
  return HZ_LA4 * 2 ** ((midi - MIDI_LA4) / SEMITONOS_POR_OCTAVA)
}
