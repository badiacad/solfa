// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearBase } from '../data/base.ts'
import { ProveedorBase } from '../data/BaseContexto.tsx'
import { CLAVE_ESTADO_SINCRONIZACION } from '../data/esquema.ts'
import { usePedirSincronizacion, useSincronizarAlVolverOnline } from './usePedirSincronizacion.ts'

const pedir = vi.fn()
const contexto = { disponible: true }
vi.mock('./SincronizacionContexto.tsx', () => ({
  useSincronizacionOpcional: () => (contexto.disponible ? { pedirSincronizacion: pedir } : null),
}))

beforeEach(() => {
  pedir.mockReset()
  pedir.mockResolvedValue(undefined)
  contexto.disponible = true
})

afterEach(() => {
  cleanup()
})

describe('usePedirSincronizacion', () => {
  it('llama a pedirSincronizacion una vez por petición, sin agrupar', () => {
    const { result } = renderHook(() => usePedirSincronizacion())

    result.current()
    result.current()
    result.current()

    expect(pedir).toHaveBeenCalledTimes(3)
  })

  it('sin proveedor no falla ni hace nada', () => {
    contexto.disponible = false
    const { result } = renderHook(() => usePedirSincronizacion())

    expect(() => result.current()).not.toThrow()
    expect(pedir).not.toHaveBeenCalled()
  })

  it('si la petición rechaza no deja un rechazo sin tratar', async () => {
    pedir.mockRejectedValue(new Error('fallo'))
    const { result } = renderHook(() => usePedirSincronizacion())

    expect(() => result.current()).not.toThrow()
    await Promise.resolve()

    expect(pedir).toHaveBeenCalledTimes(1)
  })

  it('la función es estable entre renders', () => {
    const { result, rerender } = renderHook(() => usePedirSincronizacion())
    const primera = result.current

    rerender()

    expect(result.current).toBe(primera)
  })
})

describe('useSincronizarAlVolverOnline', () => {
  let contador = 0
  function montar() {
    const base = crearBase(`solfa-online-${++contador}`)
    const envoltorio = ({ children }: { children: ReactNode }) => <ProveedorBase base={base}>{children}</ProveedorBase>
    return { base, ...renderHook(() => useSincronizarAlVolverOnline(), { wrapper: envoltorio }) }
  }
  const estado = (pendiente: boolean) => ({ clave: CLAVE_ESTADO_SINCRONIZACION, pendiente, cambiadoEn: '2026-12-01T00:00:00.000Z' }) as const
  const volverOnline = async () => {
    window.dispatchEvent(new Event('online'))
    // Deja que la lectura de la fila (asíncrona) termine antes de comprobar que no se pidió nada.
    await new Promise((resolver) => setTimeout(resolver, 20))
  }

  it('con cambios pendientes, el evento online pide una sincronización y al desmontar deja de escuchar', async () => {
    const { base, unmount } = montar()
    await base.sincronizacion.put(estado(true))

    window.dispatchEvent(new Event('online'))
    await waitFor(() => expect(pedir).toHaveBeenCalledTimes(1))

    unmount()
    await volverOnline()
    expect(pedir).toHaveBeenCalledTimes(1)
  })

  it('sin cambios pendientes, el evento online no pide nada', async () => {
    const { base } = montar()
    await base.sincronizacion.put(estado(false))

    await volverOnline()

    expect(pedir).not.toHaveBeenCalled()
  })

  it('sin fila de estado, el evento online no pide nada', async () => {
    montar()

    await volverOnline()

    expect(pedir).not.toHaveBeenCalled()
  })

  it('si no se puede leer la fila, no pide ni deja un rechazo sin tratar', async () => {
    const { base } = montar()
    vi.spyOn(base.sincronizacion, 'get').mockRejectedValue(new Error('base cerrada'))

    await volverOnline()

    expect(pedir).not.toHaveBeenCalled()
  })
})
