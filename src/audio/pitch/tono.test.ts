import { describe, expect, it } from 'vitest'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { midiDeFrecuencia } from '../../evaluacion/nota.ts'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi, type NotaSintetica } from '../sintetico.ts'
import { CLARIDAD_MINIMA, crearDetectorTono, TAMANO_VENTANA, type Tono } from './tono.ts'

const FS = FRECUENCIA_MUESTREO
/** Se analiza la ventana que empieza a los 100 ms de la nota, ya pasado el ataque. */
const DESDE_S = 0.1
const DURACION_S = 0.5

interface OpcionesVentana {
  ruido?: number
  desafinacionCents?: number
  amplitud?: number
  pesosArmonicos?: NotaSintetica['pesosArmonicos']
  frecuenciaMuestreo?: number
}

function ventanaDeNota(midi: number, opciones: OpcionesVentana = {}): Float32Array {
  const frecuenciaMuestreo = opciones.frecuenciaMuestreo ?? FS
  const hz = hzDeMidi(midi) * 2 ** ((opciones.desafinacionCents ?? 0) / 1200)
  const senal = generarSenal({
    duracionS: DURACION_S,
    notas: [{ hz, inicioS: 0, duracionS: DURACION_S, amplitud: opciones.amplitud, pesosArmonicos: opciones.pesosArmonicos }],
    ruido: opciones.ruido,
    frecuenciaMuestreo,
  })
  const desde = Math.round(DESDE_S * frecuenciaMuestreo)
  return senal.slice(desde, desde + TAMANO_VENTANA)
}

function alturaMidi(tono: Tono | null): number {
  expect(tono).not.toBeNull()
  const midi = midiDeFrecuencia(tono!.hz)
  expect(midi).not.toBeNull()
  return midi!
}

describe('crearDetectorTono', () => {
  const detectar = crearDetectorTono()

  it.each((AFINACION_ESTANDAR.gtr ?? []).map((midi, i) => [i + 1, midi] as const))(
    'reconoce la cuerda %s al aire de la guitarra (MIDI %s) en su semitono',
    (_cuerda, midi) => {
      expect(Math.round(alturaMidi(detectar(ventanaDeNota(midi), FS)))).toBe(midi)
    },
  )

  it.each((AFINACION_ESTANDAR.baj ?? []).map((midi, i) => [i + 1, midi] as const))(
    'reconoce la cuerda %s al aire del bajo (MIDI %s), también el Mi grave de 41 Hz',
    (_cuerda, midi) => {
      expect(Math.round(alturaMidi(detectar(ventanaDeNota(midi), FS)))).toBe(midi)
    },
  )

  it.each([64, 65, 67])('reconoce MIDI %s en la 1.ª cuerda con precisión de 10 cents', (midi) => {
    expect(Math.abs(alturaMidi(detectar(ventanaDeNota(midi), FS)) - midi)).toBeLessThan(0.1)
  })

  it('mide la desafinación: una nota 30 cents grave sale 0,3 semitonos por debajo', () => {
    expect(alturaMidi(detectar(ventanaDeNota(64, { desafinacionCents: -30 }), FS)) - 64).toBeCloseTo(-0.3, 1)
  })

  it('no sube una octava aunque la fundamental sea más débil que el segundo armónico', () => {
    const tono = detectar(ventanaDeNota(52, { pesosArmonicos: [0.4, 1, 0.5, 0.3] }), FS)

    expect(Math.round(alturaMidi(tono))).toBe(52)
  })

  it('funciona igual a 44,1 kHz', () => {
    const frecuenciaMuestreo = 44_100

    expect(Math.round(alturaMidi(detectar(ventanaDeNota(55, { frecuenciaMuestreo }), frecuenciaMuestreo)))).toBe(55)
  })

  it('sigue reconociendo la nota con un poco de ruido de fondo', () => {
    expect(Math.round(alturaMidi(detectar(ventanaDeNota(55, { ruido: 0.02 }), FS)))).toBe(55)
  })

  it('da la claridad mínima o más cuando reconoce una nota', () => {
    expect(detectar(ventanaDeNota(64), FS)?.claridad).toBeGreaterThanOrEqual(CLARIDAD_MINIMA)
  })

  it('una nota clara pero por debajo del volumen mínimo cuenta como silencio', () => {
    expect(detectar(ventanaDeNota(64, { amplitud: 0.001 }), FS)).toBeNull()
  })

  it('en silencio no da altura', () => {
    expect(detectar(new Float32Array(TAMANO_VENTANA), FS)).toBeNull()
  })

  it('con solo ruido no da altura', () => {
    const ruido = generarSenal({ duracionS: 0.2, ruido: 0.3, semilla: 3 }).slice(0, TAMANO_VENTANA)

    expect(detectar(ruido, FS)).toBeNull()
  })

  it('rechaza una ventana de otro tamaño', () => {
    expect(() => detectar(new Float32Array(100), FS)).toThrow(RangeError)
  })

  it('descarta claridad baja o alturas fuera de rango de la librería inyectada', () => {
    const conClaridad = (hz: number, claridad: number) => crearDetectorTono(4, () => [hz, claridad])
    const ventana = new Float32Array(4)

    expect(conClaridad(440, 0.5)(ventana, FS)).toBeNull()
    expect(conClaridad(440, Number.NaN)(ventana, FS)).toBeNull()
    expect(conClaridad(10, 0.99)(ventana, FS)).toBeNull()
    expect(conClaridad(440, 0.99)(ventana, FS)).toEqual({ hz: 440, claridad: 0.99 })
  })
})
