// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase } from '../../data/base.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import type { ConfiguracionFirebase } from '../../sync/configuracion.ts'
import type { Cuenta, ProveedorSesion, UsuarioSesion } from '../../sync/sesion.ts'
import { SincronizacionProvider, type DependenciasSincronizacionContexto } from '../../sync/SincronizacionContexto.tsx'
import { useSesion } from './useSesion.ts'

const CONFIGURACION: ConfiguracionFirebase = { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' }
const CUENTA: Cuenta = { nombre: 'Ana', correo: 'ana@ejemplo.test' }
const USUARIO: UsuarioSesion = { uid: 'uid-1', cuenta: CUENTA }

/** Proveedor falso: guarda los avisos de `observar` para poder lanzarlos desde el test. */
function proveedorFalso(cambios: Partial<ProveedorSesion> = {}) {
  const avisos: { alCambiar?: (usuario: UsuarioSesion | null) => void; alFallar?: (error: unknown) => void } = {}
  const baja = vi.fn()
  const proveedor: ProveedorSesion = {
    observar: vi.fn((alCambiar, alFallar) => {
      avisos.alCambiar = alCambiar
      avisos.alFallar = alFallar
      return baja
    }),
    entrarConVentana: vi.fn(async () => {}),
    entrarConRedireccion: vi.fn(async () => {}),
    salir: vi.fn(async () => {}),
    ...cambios,
  }
  return { proveedor, avisos, baja }
}

/** Las dependencias se crean una vez: si cambiaran en cada render, el hook volvería a cargar Firebase. */
function dependenciasCon(proveedor: ProveedorSesion): Partial<DependenciasSincronizacionContexto> {
  return { configuracion: CONFIGURACION, cargarProveedor: vi.fn(async () => proveedor) }
}

/** El hook vive dentro del proveedor de la app: la sesión es la compartida, no una propia. */
function montar(dependencias: Partial<DependenciasSincronizacionContexto>) {
  const base = crearBase('solfa-useSesion')
  const envoltorio = ({ children }: { children: ReactNode }) => (
    <ProveedorBase base={base}>
      <SincronizacionProvider dependencias={dependencias}>{children}</SincronizacionProvider>
    </ProveedorBase>
  )
  return renderHook(() => useSesion(), { wrapper: envoltorio })
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useSesion', () => {
  it('sin configuración dice "sin configurar" y no carga Firebase', () => {
    const cargarProveedor = vi.fn()
    const { result } = montar({ configuracion: null, cargarProveedor })

    expect(result.current.estado).toEqual({ fase: 'sinConfigurar' })
    expect(cargarProveedor).not.toHaveBeenCalled()
  })

  it('pasa de cargando a fuera y a dentro según avisa Firebase', async () => {
    const { proveedor, avisos } = proveedorFalso()
    const dependencias = dependenciasCon(proveedor)
    const { result } = montar(dependencias)
    expect(result.current.estado).toEqual({ fase: 'cargando' })

    await waitFor(() => expect(avisos.alCambiar).toBeDefined())
    act(() => avisos.alCambiar?.(null))
    expect(result.current.estado).toEqual({ fase: 'fuera' })
    act(() => avisos.alCambiar?.(USUARIO))
    expect(result.current.estado).toEqual({ fase: 'dentro', cuenta: CUENTA })
  })

  it('si Firebase no carga, queda "no disponible" y solo registra el código del error', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {})
    const dependencias = {
      configuracion: CONFIGURACION,
      cargarProveedor: vi.fn(async () => {
        throw Object.assign(new Error('sin red'), { code: 'auth/network-request-failed', customData: { email: CUENTA.correo } })
      }),
    }
    const { result } = montar(dependencias)

    await waitFor(() => expect(result.current.estado).toEqual({ fase: 'noDisponible' }))
    expect(consola).toHaveBeenCalledWith(expect.any(String), 'auth/network-request-failed')
    expect(JSON.stringify(consola.mock.calls)).not.toContain(CUENTA.correo)
  })

  it('un fallo al observar antes de saber si hay sesión no deja la pantalla en "cargando"', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { proveedor, avisos } = proveedorFalso()
    const dependencias = dependenciasCon(proveedor)
    const { result } = montar(dependencias)

    await waitFor(() => expect(avisos.alFallar).toBeDefined())
    act(() => avisos.alFallar?.({ code: 'auth/internal-error' }))

    expect(result.current.estado).toEqual({ fase: 'noDisponible' })
    expect(result.current.fallo).toBe(true)
  })

  it('entrar con doble clic solo abre una ventana de Google', async () => {
    let terminar: () => void = () => {}
    const entrarConVentana = vi.fn(() => new Promise<void>((resolver) => (terminar = resolver)))
    const { proveedor, avisos } = proveedorFalso({ entrarConVentana })
    const dependencias = dependenciasCon(proveedor)
    const { result } = montar(dependencias)
    await waitFor(() => expect(avisos.alCambiar).toBeDefined())

    act(() => {
      void result.current.entrar()
      void result.current.entrar()
    })
    expect(result.current.ocupado).toBe(true)
    await act(async () => terminar())

    expect(entrarConVentana).toHaveBeenCalledTimes(1)
    expect(result.current.ocupado).toBe(false)
  })

  it('si salir falla, lo avisa y deja de estar ocupado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { proveedor, avisos } = proveedorFalso({ salir: vi.fn(async () => Promise.reject(new Error('fallo'))) })
    const dependencias = dependenciasCon(proveedor)
    const { result } = montar(dependencias)
    await waitFor(() => expect(avisos.alCambiar).toBeDefined())

    await act(() => result.current.salir())

    expect(result.current.fallo).toBe(true)
    expect(result.current.ocupado).toBe(false)
  })

  it('dos consumidores bajo un mismo proveedor comparten la sesión: se carga y se observa una sola vez', async () => {
    const { proveedor, avisos } = proveedorFalso()
    const dependencias = dependenciasCon(proveedor)
    const base = crearBase('solfa-useSesion-dos')
    function Consumidor() {
      useSesion()
      return null
    }
    const envoltorio = ({ children }: { children: ReactNode }) => (
      <ProveedorBase base={base}>
        <SincronizacionProvider dependencias={dependencias}>
          <Consumidor />
          <Consumidor />
          {children}
        </SincronizacionProvider>
      </ProveedorBase>
    )
    const { result } = renderHook(() => useSesion(), { wrapper: envoltorio })
    await waitFor(() => expect(avisos.alCambiar).toBeDefined())
    act(() => avisos.alCambiar?.(USUARIO))

    expect(result.current.estado).toEqual({ fase: 'dentro', cuenta: CUENTA })
    expect(dependencias.cargarProveedor).toHaveBeenCalledTimes(1)
    expect(proveedor.observar).toHaveBeenCalledTimes(1)
  })
})
