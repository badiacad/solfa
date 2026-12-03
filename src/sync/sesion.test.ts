import { describe, expect, it, vi } from 'vitest'
import { crearSesion, type ProveedorSesion } from './sesion.ts'

function errorFirebase(code: string) {
  return Object.assign(new Error(code), { code })
}

function proveedorFalso(cambios: Partial<ProveedorSesion> = {}): ProveedorSesion {
  return {
    observar: vi.fn(() => () => {}),
    entrarConVentana: vi.fn(async () => {}),
    entrarConRedireccion: vi.fn(async () => {}),
    salir: vi.fn(async () => {}),
    ...cambios,
  }
}

describe('sesión con Google', () => {
  it('entra con la ventana emergente', async () => {
    const proveedor = proveedorFalso()
    await crearSesion(proveedor).entrar()
    expect(proveedor.entrarConVentana).toHaveBeenCalledOnce()
    expect(proveedor.entrarConRedireccion).not.toHaveBeenCalled()
  })

  it.each(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'])(
    'si la ventana no puede abrirse (%s), usa la redirección',
    async (codigo) => {
      const proveedor = proveedorFalso({ entrarConVentana: vi.fn(async () => Promise.reject(errorFirebase(codigo))) })
      await crearSesion(proveedor).entrar()
      expect(proveedor.entrarConRedireccion).toHaveBeenCalledOnce()
    },
  )

  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])('cerrar la ventana (%s) no es un error', async (codigo) => {
    const proveedor = proveedorFalso({ entrarConVentana: vi.fn(async () => Promise.reject(errorFirebase(codigo))) })
    await expect(crearSesion(proveedor).entrar()).resolves.toBeUndefined()
    expect(proveedor.entrarConRedireccion).not.toHaveBeenCalled()
  })

  it('cualquier otro error llega a quien llama', async () => {
    const red = errorFirebase('auth/network-request-failed')
    const proveedor = proveedorFalso({ entrarConVentana: vi.fn(async () => Promise.reject(red)) })
    await expect(crearSesion(proveedor).entrar()).rejects.toBe(red)
    const raro = new Error('sin código')
    await expect(crearSesion(proveedorFalso({ entrarConVentana: vi.fn(async () => Promise.reject(raro)) })).entrar()).rejects.toBe(raro)
    await expect(crearSesion(proveedorFalso({ entrarConVentana: vi.fn(async () => Promise.reject(null)) })).entrar()).rejects.toBeNull()
  })

  it('si falla la redirección, el error llega a quien llama', async () => {
    const fallo = errorFirebase('auth/unauthorized-domain')
    const proveedor = proveedorFalso({
      entrarConVentana: vi.fn(async () => Promise.reject(errorFirebase('auth/popup-blocked'))),
      entrarConRedireccion: vi.fn(async () => Promise.reject(fallo)),
    })
    await expect(crearSesion(proveedor).entrar()).rejects.toBe(fallo)
  })

  it('salir y observar pasan al proveedor', async () => {
    const proveedor = proveedorFalso()
    const sesion = crearSesion(proveedor)
    await sesion.salir()
    const alCambiar = vi.fn()
    const alFallar = vi.fn()
    sesion.observar(alCambiar, alFallar)
    expect(proveedor.salir).toHaveBeenCalledOnce()
    expect(proveedor.observar).toHaveBeenCalledWith(alCambiar, alFallar)
  })
})
