import { describe, expect, it, vi } from 'vitest'
import { TAMANO_BLOQUE } from '../bloque.ts'
import { FRECUENCIA_MUESTREO, generarSenal } from '../sintetico.ts'
import { CLICS_CALIBRACION } from './calibracion.ts'
import { crearSesionCalibracion, PPM_CALIBRACION, PREPARACION_S, type RelojMetronomo } from './sesion.ts'

const FS = FRECUENCIA_MUESTREO
const PULSO_S = 60 / PPM_CALIBRACION
/** Instante del reloj de audio al empezar la sesión: no tiene por qué ser 0. */
const INICIO_S = 7

function relojSimulado() {
  let ahora = INICIO_S
  const cancelar = vi.fn()
  const reloj = { ahoraS: () => ahora, sonarClics: vi.fn<RelojMetronomo['sonarClics']>(() => cancelar), cancelar }
  return { reloj, avanzarA: (instante: number) => (ahora = instante) }
}

/** Da a la sesión una señal grabada desde `desdeS` (reloj de audio), en bloques con su instante. */
function escuchar(sesion: { anadir(bloque: Float32Array, inicioS: number): void }, senal: Float32Array, desdeS: number) {
  for (let i = 0; i + TAMANO_BLOQUE <= senal.length; i += TAMANO_BLOQUE) sesion.anadir(senal.slice(i, i + TAMANO_BLOQUE), desdeS + i / FS)
}

describe('crearSesionCalibracion', () => {
  it('programa 8 clics a 120 ppm tras la preparación', async () => {
    const { reloj } = relojSimulado()

    const sesion = await crearSesionCalibracion(reloj, FS)

    expect(sesion.clicsS).toHaveLength(CLICS_CALIBRACION)
    expect(sesion.clicsS[0]).toBe(INICIO_S + PREPARACION_S)
    expect(sesion.clicsS[1]! - sesion.clicsS[0]!).toBe(PULSO_S)
    expect(reloj.sonarClics).toHaveBeenCalledWith(sesion.clicsS)
    sesion.cancelar()
    expect(reloj.cancelar).toHaveBeenCalled()
  })

  it('de punta a punta con aubio: palmadas 180 ms tras cada clic dan 180 ± 15 ms', async () => {
    const { reloj, avanzarA } = relojSimulado()
    const sesion = await crearSesionCalibracion(reloj, FS)
    const RETARDO_S = 0.18
    const duracionS = PREPARACION_S + CLICS_CALIBRACION * PULSO_S + 1
    const senal = generarSenal({
      duracionS,
      palmadas: sesion.clicsS.map((clic) => ({ inicioS: clic - INICIO_S + RETARDO_S })),
      ruido: 0.002,
    })

    escuchar(sesion, senal, INICIO_S)
    avanzarA(INICIO_S + duracionS)

    expect(sesion.progreso()).toEqual({ clicsSonados: CLICS_CALIBRACION, recogidas: CLICS_CALIBRACION, terminada: true })
    const resultado = sesion.resultado()
    expect(resultado.valida).toBe(true)
    expect(Math.abs(resultado.retardoMs - RETARDO_S * 1000)).toBeLessThan(15)
  })

  it('un hueco en el reloj (bloques perdidos) no desplaza los ataques siguientes', async () => {
    const { reloj } = relojSimulado()
    let bloque = 0
    // aubio simulado: un ataque en el 4.º bloque procesado, 10 ms después de su comienzo.
    const sesion = await crearSesionCalibracion(reloj, FS, async () => ({
      do: () => (++bloque === 4 ? 1 : 0),
      getLastS: () => (3 * TAMANO_BLOQUE) / FS + 0.01,
      setSilence: () => 0,
    }))
    const clic = sesion.clicsS[0]!
    const silencio = new Float32Array(TAMANO_BLOQUE)

    // Tres bloques seguidos, un hueco y el del ataque, que empieza 120 ms después del clic: el ataque cae a 130 ms.
    ;[0, 1, 2].forEach((i) => sesion.anadir(silencio, clic - 1 + (i * TAMANO_BLOQUE) / FS))
    sesion.anadir(silencio, clic + 0.12)

    // Contando solo bloques procesados, el ataque caería ~1 s antes del clic y no tendría pareja.
    expect(sesion.progreso().recogidas).toBe(1)
  })

  it('después del final no recoge más ataques', async () => {
    const { reloj } = relojSimulado()
    const procesar = vi.fn(() => 0)
    const sesion = await crearSesionCalibracion(reloj, FS, async () => ({ do: procesar, getLastS: () => 0, setSilence: () => 0 }))

    sesion.anadir(new Float32Array(TAMANO_BLOQUE), sesion.clicsS.at(-1)! + 10)

    expect(procesar).not.toHaveBeenCalled()
  })

  it('rechaza un bloque de otro tamaño', async () => {
    const sesion = await crearSesionCalibracion(relojSimulado().reloj, FS)

    expect(() => sesion.anadir(new Float32Array(10), INICIO_S)).toThrow(RangeError)
  })

  it('a mitad: cuenta los clics que han sonado y aún no ha terminado', async () => {
    const { reloj, avanzarA } = relojSimulado()
    const sesion = await crearSesionCalibracion(reloj, FS)

    avanzarA(sesion.clicsS[2]! + 0.01)

    expect(sesion.progreso()).toEqual({ clicsSonados: 3, recogidas: 0, terminada: false })
    expect(sesion.resultado()).toMatchObject({ valida: false, motivo: 'pocasPalmadas' })
  })
})
