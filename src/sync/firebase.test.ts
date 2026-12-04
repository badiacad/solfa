import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const app = vi.hoisted(() => ({ getApps: vi.fn(() => [] as unknown[]), initializeApp: vi.fn(() => ({ nombre: 'app' })), setLogLevel: vi.fn() }))
const auth = vi.hoisted(() => ({
  initializeAuth: vi.fn(() => ({ nombre: 'auth' })),
  getAuth: vi.fn(() => ({ nombre: 'auth existente' })),
  getRedirectResult: vi.fn(async () => null),
  onAuthStateChanged: vi.fn((_auth: unknown, _alCambiar: (usuario: unknown) => void, _alFallar: unknown) => () => {}),
  signInWithPopup: vi.fn(async () => ({})),
  signInWithRedirect: vi.fn(async () => {}),
  signOut: vi.fn(async () => {}),
  GoogleAuthProvider: vi.fn(),
  indexedDBLocalPersistence: {},
  browserLocalPersistence: {},
  browserPopupRedirectResolver: {},
}))
vi.mock('firebase/app', () => app)
vi.mock('firebase/auth', () => auth)

const { olvidarProveedorFirebase, proveedorFirebase } = await import('./firebase.ts')

/** El `process` de Node, donde corre Vitest (los tipos de la app son los del navegador). */
type Evento = (motivo: unknown) => void
const nodo = (globalThis as unknown as { process: { on: (e: string, f: Evento) => void; off: (e: string, f: Evento) => void } }).process

const CONFIGURACION = { apiKey: 'clave', authDomain: 'prueba.example.test', projectId: 'proyecto', appId: 'app' }

describe('proveedor de Firebase', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => olvidarProveedorFirebase())

  it('inicializa Firebase una sola vez', async () => {
    const [uno, dos] = await Promise.all([proveedorFirebase(CONFIGURACION), proveedorFirebase(CONFIGURACION)])
    expect(uno).toBe(dos)
    expect(app.initializeApp).toHaveBeenCalledOnce()
    expect(auth.initializeAuth).toHaveBeenCalledOnce()
    expect(auth.getRedirectResult).toHaveBeenCalledOnce()
  })

  it('si Auth ya existía (recarga en desarrollo), la reutiliza', async () => {
    app.getApps.mockReturnValueOnce([{ nombre: 'app' }])
    auth.initializeAuth.mockImplementationOnce(() => {
      throw Object.assign(new Error('ya'), { code: 'auth/already-initialized' })
    })
    await proveedorFirebase(CONFIGURACION)
    expect(app.initializeApp).not.toHaveBeenCalled()
    expect(auth.getAuth).toHaveBeenCalledOnce()
  })

  it('tras un fallo al arrancar, el siguiente intento vuelve a probar', async () => {
    const fallo = new Error('sin red')
    auth.initializeAuth.mockImplementationOnce(() => {
      throw fallo
    })
    await expect(proveedorFirebase(CONFIGURACION)).rejects.toBe(fallo)
    await expect(proveedorFirebase(CONFIGURACION)).resolves.toBeDefined()
    expect(auth.initializeAuth).toHaveBeenCalledTimes(2)
  })

  it('da solo el uid, el nombre y el correo de la cuenta', async () => {
    const proveedor = await proveedorFirebase(CONFIGURACION)
    const alCambiar = vi.fn()
    proveedor.observar(alCambiar, vi.fn())
    const avisar = auth.onAuthStateChanged.mock.calls[0]?.[1]
    avisar?.({ displayName: 'Ana', email: 'ana@example.test', uid: 'uid-1', accessToken: 'token' })
    avisar?.(null)
    expect(alCambiar.mock.calls).toEqual([[{ uid: 'uid-1', cuenta: { nombre: 'Ana', correo: 'ana@example.test' } }], [null]])
  })

  it('un fallo al volver de la redirección sin nadie que observe no queda sin manejar', async () => {
    const sinManejar = vi.fn()
    nodo.on('unhandledRejection', sinManejar)
    try {
      auth.getRedirectResult.mockRejectedValueOnce(new Error('dominio'))
      await proveedorFirebase(CONFIGURACION)
      await new Promise((resolver) => setTimeout(resolver, 0))
    } finally {
      nodo.off('unhandledRejection', sinManejar)
    }
    expect(sinManejar).not.toHaveBeenCalled()
  })

  it('un fallo al volver de la redirección llega a quien observa', async () => {
    const fallo = Object.assign(new Error('dominio'), { code: 'auth/unauthorized-domain' })
    auth.getRedirectResult.mockRejectedValueOnce(fallo)
    const proveedor = await proveedorFirebase(CONFIGURACION)
    const alFallar = vi.fn()
    proveedor.observar(vi.fn(), alFallar)
    await vi.waitFor(() => expect(alFallar).toHaveBeenCalledWith(fallo))
  })

  it('entra con ventana o redirección y sale con las funciones de Firebase', async () => {
    const proveedor = await proveedorFirebase(CONFIGURACION)
    await proveedor.entrarConVentana()
    await proveedor.entrarConRedireccion()
    await proveedor.salir()
    expect(auth.signInWithPopup).toHaveBeenCalledOnce()
    expect(auth.signInWithRedirect).toHaveBeenCalledOnce()
    expect(auth.signOut).toHaveBeenCalledOnce()
  })
})
