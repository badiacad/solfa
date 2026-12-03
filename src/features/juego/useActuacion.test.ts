// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Captura } from '../../audio/captura/captura.ts'
import type { ListaNotas } from '../../data/esquema.ts'
import type { IntentoGuardado, NuevoIntento } from '../../data/intentos.ts'
import type { NotaOida } from '../../juego/escucha.ts'
import { useActuacion } from './useActuacion.ts'

/** Reloj de audio falso: el test decide qué hora es. */
const reloj = { s: 0 }
const MI = 64
/** 60 ppm y 2 pulsos de preparación: empezando en 10 s, la única nota suena en 12 s. */
const INICIO_S = 10
const NOTA_S = 12
const LISTA: ListaNotas = {
  id: 'prueba',
  tempo: [{ pulso: 0, ppm: 60 }],
  compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
  notas: [{ i: 0, midi: MI, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 }],
}

const captura = { ahoraS: () => reloj.s, nombreMicrofono: 'Micrófono', frecuenciaMuestreo: 48000 } as unknown as Captura
/** Lo que el arranque falso guarda para que el test "toque" notas. */
const arranque: { alNota?: (nota: NotaOida) => void; abierta: boolean } = { abierta: false }

vi.mock('./useArranque.ts', () => ({
  useArranque: () => ({
    arrancar: async ({ alNota, preparar, iniciar }: { alNota: (n: NotaOida) => void; preparar: (c: Captura) => Promise<unknown>; iniciar: (c: Captura, p: unknown) => void }) => {
      arranque.alNota = alNota
      arranque.abierta = true
      iniciar(captura, await preparar(captura))
    },
    soltar: () => {
      arranque.abierta = false
    },
    actual: () => (arranque.abierta ? captura : null),
    montado: () => true,
  }),
}))
vi.mock('../../data/BaseContexto.tsx', () => ({ useBase: () => ({}) }))
vi.mock('../../data/dispositivo.ts', () => ({
  idDispositivo: async () => 'dispositivo',
  idEquipoAudio: async () => 'equipo',
}))
const leerCalibracion = vi.fn()
vi.mock('../../data/calibraciones.ts', () => ({ leerCalibracion: (...args: unknown[]) => leerCalibracion(...args) }))
const guardarIntento = vi.fn()
vi.mock('../../data/intentos.ts', () => ({ guardarIntento: (...args: unknown[]) => guardarIntento(...args) }))

const pedirSincronizacion = vi.fn()
vi.mock('../../sync/usePedirSincronizacion.ts', () => ({ usePedirSincronizacion: () => pedirSincronizacion }))

const GUARDADO = { estrellas: 3 } as unknown as IntentoGuardado

/** Arranca, toca la nota a tiempo y deja pasar el tiempo hasta que la pista termina. */
async function tocarEntero() {
  const hook = renderHook(() => useActuacion('gtr.g1.e01', LISTA, 1))
  reloj.s = INICIO_S
  await act(() => hook.result.current.empezar())
  act(() => arranque.alNota?.({ midi: MI, instanteS: NOTA_S }))
  reloj.s = NOTA_S + 5
  await waitFor(() => expect(hook.result.current.vista.fase).toBe('terminado'))
  return hook
}

afterEach(cleanup)

beforeEach(() => {
  reloj.s = 0
  arranque.abierta = false
  leerCalibracion.mockReset()
  guardarIntento.mockReset()
  pedirSincronizacion.mockReset()
})

describe('useActuacion', () => {
  it('con calibración puntúa el ritmo y guarda el intento una sola vez, con el retardo usado', async () => {
    leerCalibracion.mockResolvedValue({ retardoMs: 0 })
    guardarIntento.mockResolvedValue(GUARDADO)

    const { result } = await tocarEntero()

    expect(result.current.vista.ritmoPuntuado).toBe(true)
    expect(result.current.vista.final?.guardado).toBe(GUARDADO)
    expect(result.current.vista.final?.puntuacion.total).toBe(100)
    expect(guardarIntento).toHaveBeenCalledTimes(1)
    const intento = guardarIntento.mock.calls[0]?.[1] as NuevoIntento
    expect(intento).toMatchObject({ elemento: 'gtr.g1.e01', modo: 'actuacion', calibracionMs: 0 })
    expect(intento.notas).toEqual([{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }])
  })

  it('sin calibración no puntúa el ritmo y el intento no lleva retardo (R-CAL-4)', async () => {
    leerCalibracion.mockResolvedValue(undefined)
    guardarIntento.mockResolvedValue(GUARDADO)

    const { result } = await tocarEntero()

    expect(result.current.vista.ritmoPuntuado).toBe(false)
    expect((guardarIntento.mock.calls[0]?.[1] as NuevoIntento).calibracionMs).toBeNull()
    // Sin ritmo, la puntuación es solo de notas (R-CAL-4).
    expect(result.current.vista.final?.puntuacion).toMatchObject({ ritmoPuntuado: false, total: 100, notas: 100 })
  })

  it('si no se puede leer la calibración, se toca igual sin puntuar el ritmo', async () => {
    leerCalibracion.mockRejectedValue(new Error('base cerrada'))
    guardarIntento.mockResolvedValue(GUARDADO)

    const { result } = await tocarEntero()

    expect(result.current.vista.ritmoPuntuado).toBe(false)
    expect(result.current.vista.fase).toBe('terminado')
  })

  it('tras guardar el intento pide una sincronización, una sola vez', async () => {
    leerCalibracion.mockResolvedValue({ retardoMs: 0 })
    guardarIntento.mockResolvedValue(GUARDADO)

    await tocarEntero()

    expect(pedirSincronizacion).toHaveBeenCalledTimes(1)
  })

  it('si el guardado falla, no pide sincronización', async () => {
    leerCalibracion.mockResolvedValue({ retardoMs: 0 })
    guardarIntento.mockRejectedValue(new Error('cuota llena'))

    await tocarEntero()

    expect(pedirSincronizacion).not.toHaveBeenCalled()
  })

  it('si el guardado falla, el resultado se enseña igual, sin intento guardado', async () => {
    leerCalibracion.mockResolvedValue({ retardoMs: 0 })
    guardarIntento.mockRejectedValue(new Error('cuota llena'))

    const { result } = await tocarEntero()

    expect(result.current.vista.final?.guardado).toBeNull()
    expect(result.current.vista.final?.puntuacion.total).toBe(100)
  })
})
