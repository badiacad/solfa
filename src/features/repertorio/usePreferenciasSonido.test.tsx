// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { guardarAjustes, leerAjustes } from '../../data/ajustes.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { usePreferenciasSonido } from './usePreferenciasSonido.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(
    abiertas.splice(0).map(async (base) => {
      base.close()
      await base.delete()
    }),
  )
})

function preparar() {
  contador += 1
  const base = crearBase(`solfa-preferencias-sonido-${contador}`)
  abiertas.push(base)
  const envoltorio = ({ children }: { children: ReactNode }) => <ProveedorBase base={base}>{children}</ProveedorBase>
  const { result } = renderHook(() => usePreferenciasSonido(), { wrapper: envoltorio })
  return { base, result }
}

describe('usePreferenciasSonido', () => {
  it('sin nada guardado da el 70 % y tu parte callada', async () => {
    const { result } = preparar()

    await waitFor(() => expect(result.current).toMatchObject({ volumenAcompanamiento: 70, sueneMiParte: false }))
  })

  it('lo elegido se ve al momento y queda guardado', async () => {
    const { base, result } = preparar()

    act(() => result.current.cambiarVolumen(30))
    act(() => result.current.cambiarMiParte(true))

    expect(result.current).toMatchObject({ volumenAcompanamiento: 30, sueneMiParte: true })
    await waitFor(async () => expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 30, sueneMiParte: true }))
    expect(result.current).toMatchObject({ volumenAcompanamiento: 30, sueneMiParte: true })
  })

  it('un cambio que llega por sincronización después de elegir se ve', async () => {
    const { base, result } = preparar()
    act(() => result.current.cambiarVolumen(30))
    await waitFor(async () => expect((await leerAjustes(base)).volumenAcompanamiento).toBe(30))

    // La sincronización escribe en la base, no pasa por el hook.
    await act(() => guardarAjustes(base, { volumenAcompanamiento: 90, sueneMiParte: true }))

    await waitFor(() => expect(result.current).toMatchObject({ volumenAcompanamiento: 90, sueneMiParte: true }))
  })

  it('si no se puede guardar, vuelve a lo guardado y lo anota en la consola', async () => {
    const { base, result } = preparar()
    await waitFor(() => expect(result.current.volumenAcompanamiento).toBe(70))
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(base, 'transaction').mockRejectedValueOnce(new Error('almacenamiento lleno'))

    act(() => result.current.cambiarVolumen(20))
    expect(result.current.volumenAcompanamiento).toBe(20)

    await waitFor(() => expect(consola).toHaveBeenCalledTimes(1))
    expect(result.current.volumenAcompanamiento).toBe(70)
  })

  it('si falla una escritura con otra pendiente de otra clave, solo esa clave vuelve a lo guardado', async () => {
    const { base, result } = preparar()
    await waitFor(() => expect(result.current.volumenAcompanamiento).toBe(70))
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(base, 'transaction').mockRejectedValueOnce(new Error('almacenamiento lleno'))

    act(() => {
      result.current.cambiarVolumen(20)
      result.current.cambiarMiParte(true)
    })
    expect(result.current).toMatchObject({ volumenAcompanamiento: 20, sueneMiParte: true })

    await waitFor(() => expect(consola).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.volumenAcompanamiento).toBe(70))
    await waitFor(async () => expect(await leerAjustes(base)).toMatchObject({ volumenAcompanamiento: 70, sueneMiParte: true }))
    expect(result.current.sueneMiParte).toBe(true)
  })
})
