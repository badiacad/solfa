// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Captura } from '../../audio/captura/captura.ts'
import type { ListaNotas } from '../../data/esquema.ts'
import type { NuevoIntento } from '../../data/intentos.ts'
import type { NotaOida } from '../../juego/escucha.ts'
import { usePractica } from './usePractica.ts'

const MI = 64
const FA = 65
const INICIO_S = 10
const LISTA: ListaNotas = {
  id: 'prueba',
  tempo: [{ pulso: 0, ppm: 60 }],
  compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
  notas: [
    { i: 0, midi: MI, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 },
    { i: 1, midi: FA, inicio: 1, duracion: 1, compas: 1, cuerda: 1, traste: 1 },
  ],
}

const reloj = { s: 0 }
const captura = { ahoraS: () => reloj.s, nombreMicrofono: 'Micrófono', frecuenciaMuestreo: 48000 } as unknown as Captura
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
const guardarIntento = vi.fn()
vi.mock('../../data/intentos.ts', () => ({ guardarIntento: (...args: unknown[]) => guardarIntento(...args) }))

const pedirSincronizacion = vi.fn()
vi.mock('../../sync/usePedirSincronizacion.ts', () => ({ usePedirSincronizacion: () => pedirSincronizacion }))

/** Tempo al 100 %: 60 ppm y 2 pulsos de preparación, así que las notas tocan en 12 s y 13 s. */
const TEMPO_PRUEBA = 100

/** Toca Fa (fallo en la primera nota), Mi y Fa: la práctica acaba con un fallo. */
async function tocarConUnFallo() {
  const hook = renderHook(() => usePractica('gtr.g1.e07', LISTA, TEMPO_PRUEBA))
  reloj.s = INICIO_S
  await act(() => hook.result.current.empezar())
  const tocar = (midi: number, instanteS: number) => act(() => arranque.alNota?.({ midi, instanteS }))
  tocar(FA, 12)
  tocar(MI, 12.5)
  tocar(FA, 13.5)
  return { hook, tocar }
}

async function practicarConUnFallo() {
  const tocado = await tocarConUnFallo()
  await waitFor(() => expect(tocado.hook.result.current.vista.fase).toBe('terminado'))
  return tocado
}

afterEach(cleanup)

beforeEach(() => {
  reloj.s = 0
  arranque.abierta = false
  guardarIntento.mockReset()
  pedirSincronizacion.mockReset()
})

describe('usePractica', () => {
  it('guarda el intento sin puntuación ni calibración, con cada fallo y el ritmo no exigido', async () => {
    guardarIntento.mockResolvedValue({})

    const { hook } = await practicarConUnFallo()

    expect(hook.result.current.vista.final).toMatchObject({ totalNotas: 2, guardado: true, tempoPorcentaje: 100 })
    const intento = guardarIntento.mock.calls[0]?.[1] as NuevoIntento
    expect(intento).toMatchObject({ elemento: 'gtr.g1.e07', modo: 'practica', calibracionMs: null })
    expect(intento.notas).toEqual([expect.objectContaining({ i: 0, ritmo: 'noExigido' })])
  })

  it('una nota que llega mientras se guarda no guarda otra vez', async () => {
    let terminarGuardado: () => void = () => {}
    guardarIntento.mockImplementation(() => new Promise<void>((resolver) => (terminarGuardado = resolver)))

    const { hook, tocar } = await tocarConUnFallo()
    expect(hook.result.current.vista.fase).toBe('guardando')
    tocar(MI, 15)
    await act(async () => terminarGuardado())

    expect(guardarIntento).toHaveBeenCalledTimes(1)
    expect(hook.result.current.vista.fase).toBe('terminado')
  })

  it('el resumen cuenta una vez la nota fallada', async () => {
    guardarIntento.mockResolvedValue({})

    const { hook } = await practicarConUnFallo()

    expect(hook.result.current.vista.final?.resumen).toMatchObject({ notasFalladas: 1, fraccionFallada: 0.5 })
    expect(hook.result.current.vista.final?.repetido).toBeNull()
  })

  it('tras guardar el intento pide una sincronización, una sola vez', async () => {
    guardarIntento.mockResolvedValue({})

    await practicarConUnFallo()

    expect(pedirSincronizacion).toHaveBeenCalledTimes(1)
  })

  it('si el guardado falla, no pide sincronización', async () => {
    guardarIntento.mockRejectedValue(new Error('cuota llena'))

    await practicarConUnFallo()

    expect(pedirSincronizacion).not.toHaveBeenCalled()
  })

  it('si el guardado falla, el resumen sale igual con su aviso', async () => {
    guardarIntento.mockRejectedValue(new Error('cuota llena'))

    const { hook } = await practicarConUnFallo()

    expect(hook.result.current.vista.final?.guardado).toBe(false)
    expect(hook.result.current.vista.final?.resumen.notasFalladas).toBe(1)
  })

  it('el micrófono se suelta al terminar', async () => {
    guardarIntento.mockResolvedValue({})

    await practicarConUnFallo()

    expect(arranque.abierta).toBe(false)
  })
})
