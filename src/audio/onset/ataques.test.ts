import { describe, expect, it } from 'vitest'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi } from '../sintetico.ts'
import { crearDetectorAtaques, detectarAtaques, SALTO_ATAQUES, SILENCIO_DB, VENTANA_ATAQUES, type OnsetLibreria } from './ataques.ts'

const FS = FRECUENCIA_MUESTREO
/** Margen con que se exige encontrar cada ataque: muy por debajo de la ventana a tiempo más estrecha (40 ms). */
const MARGEN_S = 0.02

function cercanos(encontrados: number[], esperados: number[]): boolean {
  return esperados.every((esperado) => encontrados.some((t) => Math.abs(t - esperado) <= MARGEN_S))
}

describe('detectarAtaques (aubio)', () => {
  it('encuentra el ataque de cada nota de Mi, Fa y Sol a 72 ppm', async () => {
    const pulso = 60 / 72
    const inicios = [0.5, 0.5 + pulso, 0.5 + 2 * pulso, 0.5 + 3 * pulso]
    const midis = [64, 65, 67, 65]
    const senal = generarSenal({
      duracionS: 4,
      notas: inicios.map((inicioS, i) => ({ hz: hzDeMidi(midis[i]!), inicioS, duracionS: pulso })),
    })

    const ataques = await detectarAtaques(senal, FS)

    expect(cercanos(ataques, inicios)).toBe(true)
    expect(ataques).toHaveLength(inicios.length)
  })

  it('encuentra 8 palmadas a 60 ppm (calibración)', async () => {
    const inicios = Array.from({ length: 8 }, (_, i) => 0.5 + i)
    const senal = generarSenal({ duracionS: 9, palmadas: inicios.map((inicioS) => ({ inicioS })), ruido: 0.002 })

    const ataques = await detectarAtaques(senal, FS)

    expect(cercanos(ataques, inicios)).toBe(true)
    expect(ataques).toHaveLength(inicios.length)
    // El sesgo que quede lo absorbe la calibración (R-CAL); aquí se exige poco error y poca dispersión.
    const errores = ataques.map((t, i) => (t - inicios[i]!) * 1000)
    expect(Math.max(...errores.map(Math.abs))).toBeLessThan(15)
    expect(Math.max(...errores) - Math.min(...errores)).toBeLessThan(5)
  })

  it('límite conocido: un ataque en la primera ventana (~21 ms) se descarta', async () => {
    const senal = generarSenal({ duracionS: 1, palmadas: [{ inicioS: 0.005 }] })

    expect(await detectarAtaques(senal, FS)).toEqual([])
  })

  it('en silencio no encuentra ataques', async () => {
    expect(await detectarAtaques(new Float32Array(FS * 2), FS)).toEqual([])
  })

  it('con un ruido de fondo suave no se inventa ataques', async () => {
    expect(await detectarAtaques(generarSenal({ duracionS: 2, ruido: 0.003 }), FS)).toEqual([])
  })
})

describe('crearDetectorAtaques', () => {
  function onsetSimulado(ataqueEnBloque: number): OnsetLibreria {
    let bloque = 0
    return {
      do: () => (bloque++ === ataqueEnBloque ? 1 : 0),
      getLastS: () => 1.25,
      setSilence: () => 0,
    }
  }

  it('devuelve el instante solo en el bloque del ataque', async () => {
    const detector = await crearDetectorAtaques(FS, async () => onsetSimulado(1))
    const bloque = new Float32Array(SALTO_ATAQUES)

    expect(detector.procesar(bloque)).toBeNull()
    expect(detector.procesar(bloque)).toBe(1.25)
    expect(detector.procesar(bloque)).toBeNull()
  })

  it('descarta el ataque falso que aubio da al empezar', async () => {
    const detector = await crearDetectorAtaques(FS, async () => ({ do: () => 1, getLastS: () => 0, setSilence: () => 0 }))

    expect(detector.procesar(new Float32Array(SALTO_ATAQUES))).toBeNull()
  })

  it('pasa ventana, salto y frecuencia a la librería y fija el silencio', async () => {
    const llamadas: number[][] = []
    const silencios: number[] = []
    await crearDetectorAtaques(FS, async (...args) => {
      llamadas.push(args)
      return { ...onsetSimulado(0), setSilence: (silencio) => (silencios.push(silencio), 0) }
    })

    expect(llamadas).toEqual([[VENTANA_ATAQUES, SALTO_ATAQUES, FS]])
    expect(silencios).toEqual([SILENCIO_DB])
  })

  it('rechaza un bloque de otro tamaño', async () => {
    const detector = await crearDetectorAtaques(FS, async () => onsetSimulado(0))

    expect(() => detector.procesar(new Float32Array(10))).toThrow(RangeError)
  })
})
