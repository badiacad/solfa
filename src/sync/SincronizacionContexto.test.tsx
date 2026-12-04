// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearBase } from '../data/base.ts'
import { ProveedorBase } from '../data/BaseContexto.tsx'
import { CLAVE_ESTADO_SINCRONIZACION } from '../data/esquema.ts'
import type { ConfiguracionFirebase } from './configuracion.ts'
import type { ClienteNube } from './nube.ts'
import type { ProveedorSesion, UsuarioSesion } from './sesion.ts'
import { crearSincronizador as crearSincronizadorReal, type Candado, type DependenciasSincronizacion, type ResultadoSincronizacion } from './sincronizar.ts'
import {
  INTERVALO_MINIMO_SINCRONIZACION_MS,
  SincronizacionProvider,
  useSincronizacion,
  useSincronizacionOpcional,
  type DependenciasSincronizacionContexto,
  type SincronizacionContexto,
} from './SincronizacionContexto.tsx'

const CONFIGURACION: ConfiguracionFirebase = { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' }
const ANA: UsuarioSesion = { uid: 'uid-ana', cuenta: { nombre: 'Ana', correo: 'ana@ejemplo.test' } }
const LUIS: UsuarioSesion = { uid: 'uid-luis', cuenta: { nombre: 'Luis', correo: 'luis@ejemplo.test' } }
const OK: ResultadoSincronizacion = { resultado: 'ok' }
const FILA = { clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: false, cambiadoEn: '2026-12-01T00:00:00.000Z' } as const
const FILA_CON_RASTRO = { ...FILA, ultimaSincronizacion: '2026-12-01T00:00:00.000Z', ultimoError: 'red' } as const
/** La fila tras un reinicio: pendiente, sin última sincronización ni error. */
const FILA_REINICIADA = { clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: true, cambiadoEn: expect.any(String) as unknown }

let contador = 0

/** Todo falso: la sesión (con los avisos para lanzarlos desde el test), la nube, los sincronizadores y el candado. */
/** Candado falso: cuenta las veces que se pide y, si se da, espera antes de ejecutar la tarea. */
function candadoFalso(antes: () => Promise<void> = async () => {}) {
  const pedidas = vi.fn()
  const candado: Candado = async (tarea) => {
    pedidas()
    await antes()
    return tarea()
  }
  return { candado, pedidas }
}

function montar(cambios: Partial<DependenciasSincronizacionContexto> = {}, { configuracionEnLinea = false, opcional = false } = {}) {
  const base = crearBase(`solfa-sincronizacion-${++contador}`)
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
  }
  const sincronizadores: { sincronizar: ReturnType<typeof vi.fn<(d: DependenciasSincronizacion) => Promise<ResultadoSincronizacion>>>; descartar: ReturnType<typeof vi.fn> }[] = []
  const { candado, pedidas } = candadoFalso()
  const dependencias: Partial<DependenciasSincronizacionContexto> = {
    configuracion: CONFIGURACION,
    cargarProveedor: vi.fn(async () => proveedor),
    crearNube: vi.fn(() => ({}) as ClienteNube),
    crearSincronizador: vi.fn(() => {
      const sincronizador = { sincronizar: vi.fn(async () => OK), descartar: vi.fn() }
      sincronizadores.push(sincronizador)
      return sincronizador
    }),
    candado,
    ...cambios,
  }
  const envoltorio = ({ children }: { children: ReactNode }) => (
    <ProveedorBase base={base}>
      <SincronizacionProvider dependencias={configuracionEnLinea ? { ...dependencias, configuracion: { ...CONFIGURACION } } : dependencias}>{children}</SincronizacionProvider>
    </ProveedorBase>
  )
  const hook = renderHook(() => (opcional ? useSincronizacionOpcional() : useSincronizacion()) as SincronizacionContexto, { wrapper: envoltorio })
  const entrarComo = async (usuario: UsuarioSesion | null) => {
    await waitFor(() => expect(avisos.alCambiar).toBeDefined())
    act(() => avisos.alCambiar?.(usuario))
  }
  /** Al entrar ya sincroniza una vez: se espera a esa y se salta el intervalo (solo el reloj) para que la siguiente salga al momento. */
  const entrarYSaltar = async (usuario: UsuarioSesion = ANA) => {
    await entrarComo(usuario)
    await waitFor(() => expect(sincronizadores.at(-1)?.sincronizar).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(hook.result.current.sincronizacion.fase).toBe('terminada'))
    sincronizadores.at(-1)?.sincronizar.mockClear()
    saltarIntervalo()
  }
  return { ...hook, base, dependencias, proveedor, baja, avisos, sincronizadores, candado: pedidas, entrarComo, entrarYSaltar }
}

/** Mueve solo el reloj (los temporizadores siguen reales) para dejar atrás el intervalo mínimo entre sincronizaciones. */
function saltarIntervalo() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.now() + INTERVALO_MINIMO_SINCRONIZACION_MS)
}

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('SincronizacionProvider', () => {
  it('sin configuración no carga Firebase y pedir sincronización no hace nada', async () => {
    const cargarProveedor = vi.fn()
    const { result, sincronizadores } = montar({ configuracion: null, cargarProveedor })

    expect(result.current.estado).toEqual({ fase: 'sinConfigurar' })
    await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
    expect(cargarProveedor).not.toHaveBeenCalled()
    expect(sincronizadores).toHaveLength(0)
  })

  it('si Firebase no carga, queda "no disponible" y pedir sincronización no hace nada', async () => {
    const cargarProveedor = vi.fn(async () => Promise.reject(Object.assign(new Error('sin red'), { code: 'auth/network-request-failed' })))
    const { result } = montar({ cargarProveedor })

    await waitFor(() => expect(result.current.estado).toEqual({ fase: 'noDisponible' }))
    await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
  })

  it('sin sesión (fuera) no sincroniza', async () => {
    const { result, entrarComo, sincronizadores } = montar()
    await entrarComo(null)

    expect(result.current.estado).toEqual({ fase: 'fuera' })
    await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
    expect(sincronizadores).toHaveLength(0)
  })

  describe('al entrar', () => {
    it('al entrar sincroniza una vez, sin que nadie lo pida', async () => {
      const { entrarComo, sincronizadores, base } = montar()
      await entrarComo(null)
      expect(sincronizadores).toHaveLength(0)

      await entrarComo(ANA)

      await waitFor(() => expect(sincronizadores).toHaveLength(1))
      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledWith(expect.objectContaining({ base, uid: ANA.uid }))
    })

    it('al arrancar con la sesión abierta sincroniza una vez', async () => {
      const { entrarComo, sincronizadores, result } = montar()

      await entrarComo(ANA)

      await waitFor(() => expect(result.current.sincronizacion).toEqual({ fase: 'terminada', resultado: OK }))
      expect(sincronizadores).toHaveLength(1)
      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
    })

    it('un aviso repetido de la misma cuenta no vuelve a sincronizar', async () => {
      const { entrarComo, sincronizadores } = montar()
      await entrarComo(ANA)
      await waitFor(() => expect(sincronizadores).toHaveLength(1))

      await entrarComo({ ...ANA, cuenta: { nombre: 'Ana B', correo: ANA.cuenta.correo } })

      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
    })

    it('al cambiar de cuenta, la nueva sincroniza al entrar con su uid', async () => {
      const { entrarYSaltar, entrarComo, sincronizadores } = montar()
      await entrarYSaltar()

      await entrarComo(LUIS)

      await waitFor(() => expect(sincronizadores[1]?.sincronizar).toHaveBeenCalledTimes(1))
      expect(sincronizadores[1]?.sincronizar).toHaveBeenCalledWith(expect.objectContaining({ uid: LUIS.uid }))
    })

    it('sin conexión no sincroniza al entrar ni al pedir', async () => {
      const { entrarComo, sincronizadores, result } = montar({ enLinea: () => false })

      await entrarComo(ANA)
      await waitFor(() => expect(sincronizadores).toHaveLength(1))

      await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
      expect(sincronizadores[0]?.sincronizar).not.toHaveBeenCalled()
      expect(result.current.sincronizacion).toEqual({ fase: 'inactiva' })
    })

    it('sin conexión al entrar deja la fila pendiente conservando el resto, y al volver online se sincroniza una vez', async () => {
      let conexion = false
      const { entrarComo, sincronizadores, base, result } = montar({ enLinea: () => conexion })
      await base.sincronizacion.put(FILA_CON_RASTRO)
      await entrarComo(ANA)

      await waitFor(async () => expect((await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))?.pendiente).toBe(true))
      expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({
        ultimaSincronizacion: FILA_CON_RASTRO.ultimaSincronizacion,
        ultimoError: FILA_CON_RASTRO.ultimoError,
      })
      expect(sincronizadores[0]?.sincronizar).not.toHaveBeenCalled()

      // Lo que hace el disparador `online`: pide solo si hay `pendiente`.
      conexion = true
      expect((await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))?.pendiente).toBe(true)
      await act(async () => {
        await result.current.pedirSincronizacion()
      })
      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
    })

    it('una petición sin conexión también marca la fila pendiente', async () => {
      const { entrarComo, base, result } = montar({ enLinea: () => false })
      await entrarComo(ANA)
      await waitFor(async () => expect((await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))?.pendiente).toBe(true))
      await base.sincronizacion.put(FILA)

      await act(async () => {
        await result.current.pedirSincronizacion()
      })
      expect((await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))?.pendiente).toBe(true)
    })

    it('al volver la conexión, pedir sincroniza', async () => {
      let conexion = false
      const { entrarComo, sincronizadores, result } = montar({ enLinea: () => conexion })
      await entrarComo(ANA)
      await waitFor(() => expect(sincronizadores).toHaveLength(1))
      expect(sincronizadores[0]?.sincronizar).not.toHaveBeenCalled()

      conexion = true
      await act(async () => {
        await result.current.pedirSincronizacion()
      })

      expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
    })
  })

  describe.each(['permiso', 'cuota'] as const)('tras un resultado %s', (codigo) => {
    const FALLO: ResultadoSincronizacion = { resultado: 'error', codigo }

    it('no vuelve a sincronizar hasta el siguiente cambio de sesión: las peticiones se ignoran', async () => {
      const sincronizar = vi.fn(async (): Promise<ResultadoSincronizacion> => FALLO)
      const { entrarComo, result, avisos } = montar({ crearSincronizador: vi.fn(() => ({ sincronizar, descartar: vi.fn() })) })
      await entrarComo(ANA)
      await waitFor(() => expect(result.current.sincronizacion).toEqual({ fase: 'terminada', resultado: FALLO }))
      saltarIntervalo()

      await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
      await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
      expect(sincronizar).toHaveBeenCalledTimes(1)

      act(() => avisos.alCambiar?.(LUIS))
      await waitFor(() => expect(sincronizar).toHaveBeenCalledTimes(2))
      expect(sincronizar).toHaveBeenLastCalledWith(expect.objectContaining({ uid: LUIS.uid }))
    })

    it('la petición agrupada que esperaba no sale', async () => {
      let terminar: (resultado: ResultadoSincronizacion) => void = () => {}
      const sincronizar = vi.fn(() => new Promise<ResultadoSincronizacion>((resolver) => (terminar = resolver)))
      const { entrarComo, result } = montar({ crearSincronizador: vi.fn(() => ({ sincronizar, descartar: vi.fn() })) })
      await entrarComo(ANA)
      await waitFor(() => expect(sincronizar).toHaveBeenCalledTimes(1))
      const agrupada = result.current.pedirSincronizacion()

      await act(async () => {
        terminar(FALLO)
        await agrupada
      })

      await expect(agrupada).resolves.toBeUndefined()
      expect(sincronizar).toHaveBeenCalledTimes(1)
    })
  })

  it('con sesión sincroniza con su uid y su nube, y expone el estado sin el uid', async () => {
    const { result, entrarYSaltar, sincronizadores, base, dependencias } = montar()
    await entrarYSaltar()

    expect(result.current.estado).toEqual({ fase: 'dentro', cuenta: ANA.cuenta })
    await act(async () => {
      await result.current.pedirSincronizacion()
    })

    expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledWith({ base, nube: expect.anything() as unknown, uid: ANA.uid, vigente: expect.any(Function) as unknown })
    expect(dependencias.crearNube).toHaveBeenCalledWith(CONFIGURACION)
    expect(result.current.sincronizacion).toEqual({ fase: 'terminada', resultado: OK })
    expect(JSON.stringify(result.current.estado)).not.toContain(ANA.uid)
    expect(JSON.stringify(result.current.sincronizacion)).not.toContain(ANA.uid)
  })

  it('pedir sincronización devuelve el resultado del sincronizador', async () => {
    const error: ResultadoSincronizacion = { resultado: 'error', codigo: 'red' }
    const { result, entrarYSaltar, sincronizadores } = montar()
    await entrarYSaltar()
    sincronizadores[0]?.sincronizar.mockResolvedValueOnce(error)

    let devuelto: ResultadoSincronizacion | undefined
    await act(async () => {
      devuelto = await result.current.pedirSincronizacion()
    })

    expect(devuelto).toEqual(error)
    expect(result.current.sincronizacion).toEqual({ fase: 'terminada', resultado: error })
  })

  it('mientras sincroniza, el estado es "sincronizando"', async () => {
    let terminar: (resultado: ResultadoSincronizacion) => void = () => {}
    const { result, entrarYSaltar, sincronizadores } = montar()
    await entrarYSaltar()
    sincronizadores[0]?.sincronizar.mockImplementationOnce(() => new Promise((resolver) => (terminar = resolver)))

    let pedida: Promise<unknown> = Promise.resolve()
    act(() => {
      pedida = result.current.pedirSincronizacion()
    })
    expect(result.current.sincronizacion).toEqual({ fase: 'sincronizando' })
    await act(async () => {
      terminar(OK)
      await pedida
    })

    expect(result.current.sincronizacion).toEqual({ fase: 'terminada', resultado: OK })
  })

  it('al salir de la cuenta deja de sincronizar y reinicia la fila de estado sin tocar el progreso local', async () => {
    const { result, entrarYSaltar, entrarComo, sincronizadores, base, candado } = montar()
    await entrarYSaltar()
    await base.sincronizacion.put(FILA_CON_RASTRO)
    await base.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FILA.cambiadoEn })
    candado.mockClear()

    await entrarComo(null)

    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
    expect(candado).toHaveBeenCalledOnce()
    expect(await base.ajustes.get('tema')).toMatchObject({ valor: 'oscuro' })
    await expect(result.current.pedirSincronizacion()).resolves.toBeUndefined()
    expect(sincronizadores).toHaveLength(1)
    expect(sincronizadores[0]?.sincronizar).not.toHaveBeenCalled()
  })

  it('el reinicio espera al candado: no pisa una sincronización en curso', async () => {
    let soltar: () => void = () => {}
    const ocupado = new Promise<void>((resolver) => (soltar = resolver))
    const { candado, pedidas } = candadoFalso(() => ocupado)
    const { entrarYSaltar, entrarComo, base } = montar({ candado })
    await entrarYSaltar()
    await base.sincronizacion.put(FILA_CON_RASTRO)

    await entrarComo(null)
    await waitFor(() => expect(pedidas).toHaveBeenCalled())
    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toBeDefined()

    soltar()
    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
  })

  it('al cambiar de uid reinicia la fila y crea un sincronizador nuevo, sin reutilizar el anterior', async () => {
    const { entrarYSaltar, entrarComo, sincronizadores, base } = montar()
    await entrarYSaltar()
    await base.sincronizacion.put(FILA_CON_RASTRO)

    await entrarComo(LUIS)
    await waitFor(() => expect(sincronizadores).toHaveLength(2))
    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
    await waitFor(() => expect(sincronizadores[1]?.sincronizar).toHaveBeenCalledTimes(1))

    expect(sincronizadores[0]?.sincronizar).not.toHaveBeenCalled()
    expect(sincronizadores[1]?.sincronizar).toHaveBeenCalledWith(expect.objectContaining({ uid: LUIS.uid }))
  })

  it('un aviso repetido de la misma cuenta no reinicia nada ni crea otro sincronizador', async () => {
    const { entrarYSaltar, entrarComo, sincronizadores, base, candado } = montar()
    await entrarYSaltar()
    await base.sincronizacion.put(FILA_CON_RASTRO)
    candado.mockClear()

    await entrarComo({ ...ANA, cuenta: { nombre: 'Ana B', correo: ANA.cuenta.correo } })

    expect(sincronizadores).toHaveLength(1)
    expect(candado).not.toHaveBeenCalled()
    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toBeDefined()
  })

  it('el resultado de una cuenta que ya salió no se enseña', async () => {
    let terminar: (resultado: ResultadoSincronizacion) => void = () => {}
    const { result, entrarYSaltar, entrarComo, sincronizadores } = montar()
    await entrarYSaltar()
    sincronizadores[0]?.sincronizar.mockImplementationOnce(() => new Promise((resolver) => (terminar = resolver)))
    let pedida: Promise<unknown> = Promise.resolve()
    act(() => {
      pedida = result.current.pedirSincronizacion()
    })

    await entrarComo(null)
    await act(async () => {
      terminar(OK)
      await pedida
    })

    expect(result.current.sincronizacion).toEqual({ fase: 'inactiva' })
  })

  it('si el candado falla, el reinicio no lanza', async () => {
    const pedidas = vi.fn()
    const candado: Candado = () => {
      pedidas()
      return Promise.reject(new DOMException('plazo', 'AbortError'))
    }
    const { result, entrarComo } = montar({ candado })
    await entrarComo(ANA)

    await entrarComo(null)

    await waitFor(() => expect(pedidas).toHaveBeenCalled())
    expect(result.current.estado).toEqual({ fase: 'fuera' })
  })

  it('si el candado falla, reinicia la fila igualmente sin él y registra solo el código', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const candado: Candado = () => Promise.reject(Object.assign(new Error('correo@ejemplo.com'), { code: 'plazo' }))
    const { entrarComo, base } = montar({ candado })
    await base.sincronizacion.put(FILA_CON_RASTRO)
    await entrarComo(ANA)

    await entrarComo(null)

    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
    const registrado = error.mock.calls.flat().map(String).join(' ')
    expect(registrado).toContain('plazo')
    expect(registrado).not.toContain('correo@ejemplo.com')
    error.mockRestore()
  })

  it('una sincronización en curso y otra en espera de la cuenta que sale no llegan a escribir en la nube ni en la fila de la siguiente', async () => {
    let soltarLectura: () => void = () => {}
    const lectura = new Promise<void>((resolver) => (soltarLectura = resolver))
    const escribir = vi.fn(async () => {})
    const leer = vi.fn(async () => {
      await lectura
      return { progreso: {}, estadisticas: {}, puntosDebiles: {} }
    })
    const { result, entrarComo, base, avisos } = montar({
      crearSincronizador: crearSincronizadorReal,
      crearNube: () => ({ leer, escribir }),
    })
    await entrarComo(ANA)
    await base.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FILA.cambiadoEn })
    await base.sincronizacion.put(FILA_CON_RASTRO)

    // Una en curso (bloqueada en la lectura) y otra agrupada que, al cumplirse el intervalo, queda esperando en la cola.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    try {
      let enCurso: Promise<unknown> = Promise.resolve()
      let enEspera: Promise<unknown> = Promise.resolve()
      act(() => {
        enCurso = result.current.pedirSincronizacion()
      })
      await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(1))
      act(() => {
        enEspera = result.current.pedirSincronizacion()
      })

      await act(async () => {
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS)
      })

      act(() => avisos.alCambiar?.(null))
      soltarLectura()
      await act(async () => {
        await Promise.all([enCurso, enEspera])
      })
      act(() => avisos.alCambiar?.(LUIS))
      await act(async () => {
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS)
      })
    } finally {
      vi.useRealTimers()
    }

    expect(escribir).not.toHaveBeenCalled()
    expect(leer).toHaveBeenCalledTimes(1)
    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
  })

  it('al salir de la cuenta se descarta el turno en espera del sincronizador de esa sesión', async () => {
    const { entrarYSaltar, entrarComo, sincronizadores } = montar()
    await entrarYSaltar()

    await entrarComo(null)

    expect(sincronizadores[0]?.descartar).toHaveBeenCalled()
  })

  it('al arrancar sin sesión y sin rastro de sincronización en la fila no la toca ni pide el candado', async () => {
    const { entrarComo, base, candado } = montar()
    await base.sincronizacion.put(FILA)

    await entrarComo(null)

    expect(candado).not.toHaveBeenCalled()
    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA)
  })

  it('al arrancar sin sesión con la fila de una sesión anterior (caducó con la app cerrada), la reinicia', async () => {
    const { entrarComo, base } = montar()
    await base.sincronizacion.put(FILA_CON_RASTRO)

    await entrarComo(null)

    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
  })

  it('al arrancar sin sesión con un último error y sin última sincronización, también la reinicia', async () => {
    const { entrarComo, base } = montar()
    await base.sincronizacion.put({ ...FILA, ultimoError: 'permiso' })

    await entrarComo(null)

    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
  })

  it('A, salir y B: la fila queda limpia', async () => {
    const { entrarYSaltar, entrarComo, sincronizadores, base } = montar()
    await entrarYSaltar()
    await base.sincronizacion.put(FILA_CON_RASTRO)

    await entrarComo(null)
    await entrarComo(LUIS)

    await waitFor(() => expect(sincronizadores).toHaveLength(2))
    await waitFor(async () => expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual(FILA_REINICIADA))
  })

  it('fallo vuelve a false cuando el observador emite bien tras un error', async () => {
    const { result, entrarComo, avisos } = montar()
    await entrarComo(null)
    act(() => avisos.alFallar?.({ code: 'auth/internal-error' }))
    expect(result.current.fallo).toBe(true)

    await entrarComo(ANA)

    expect(result.current.fallo).toBe(false)
  })

  it('una configuración creada en línea no provoca bucles de render', async () => {
    const { result, entrarComo, sincronizadores } = montar({}, { configuracionEnLinea: true })
    await entrarComo(ANA)

    await waitFor(() => expect(result.current.sincronizacion.fase).toBe('terminada'))
    expect(sincronizadores).toHaveLength(1)
    expect(sincronizadores[0]?.sincronizar).toHaveBeenCalledTimes(1)
    expect(result.current.estado).toEqual({ fase: 'dentro', cuenta: ANA.cuenta })
    expect(console.error).not.toHaveBeenCalled()
  })

  it('al desmontar el proveedor da de baja el observador', async () => {
    const { baja, unmount, avisos } = montar()
    await waitFor(() => expect(avisos.alCambiar).toBeDefined())

    unmount()

    expect(baja).toHaveBeenCalledTimes(1)
  })

  it('si se desmonta antes de que cargue Firebase, no llega a observar', async () => {
    let cargar: (proveedor: ProveedorSesion) => void = () => {}
    const { proveedor, unmount } = montar({ cargarProveedor: vi.fn(() => new Promise<ProveedorSesion>((resolver) => (cargar = resolver))) })

    unmount()
    await act(async () => cargar(proveedor))

    expect(proveedor.observar).not.toHaveBeenCalled()
  })

  it('useSincronizacionOpcional devuelve null sin proveedor y el contexto con él', async () => {
    expect(renderHook(() => useSincronizacionOpcional()).result.current).toBeNull()

    const { result } = montar({}, { opcional: true })
    expect(result.current.estado.fase).toBeDefined()
  })

  describe('agrupación de peticiones', () => {
    afterEach(() => vi.useRealTimers())

    async function conSesion() {
      const montado = montar()
      await montado.entrarComo(ANA)
      await waitFor(() => expect(montado.sincronizadores).toHaveLength(1))
      const sincronizar = montado.sincronizadores[0]?.sincronizar
      if (!sincronizar) throw new Error('sin sincronizador')
      await waitFor(() => expect(sincronizar).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(montado.result.current.sincronizacion.fase).toBe('terminada'))
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
      // La sincronización de la entrada ya gastó el primer hueco: se deja pasar el intervalo.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS)
      })
      sincronizar.mockClear()
      return { ...montado, sincronizar }
    }

    it('la primera sale al momento y las de antes del intervalo se agrupan en una que sale al cumplirse', async () => {
      const { result, sincronizar } = await conSesion()
      const pedidas: Promise<ResultadoSincronizacion | undefined>[] = []

      await act(async () => {
        pedidas.push(result.current.pedirSincronizacion())
      })
      expect(sincronizar).toHaveBeenCalledTimes(1)
      await act(async () => {
        pedidas.push(result.current.pedirSincronizacion(), result.current.pedirSincronizacion())
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS - 1)
      })
      expect(sincronizar).toHaveBeenCalledTimes(1)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })

      expect(sincronizar).toHaveBeenCalledTimes(2)
      expect(await Promise.all(pedidas)).toEqual([OK, OK, OK])
    })

    it('pasado el intervalo, una petición nueva sale al momento', async () => {
      const { result, sincronizar } = await conSesion()
      await act(async () => {
        await result.current.pedirSincronizacion()
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS)
        await result.current.pedirSincronizacion()
      })

      expect(sincronizar).toHaveBeenCalledTimes(2)
    })

    it('al salir de la cuenta se limpia el temporizador y la petición agrupada no sale', async () => {
      const { result, sincronizar, avisos } = await conSesion()
      let agrupada: Promise<ResultadoSincronizacion | undefined> = Promise.resolve(OK)
      await act(async () => {
        await result.current.pedirSincronizacion()
        agrupada = result.current.pedirSincronizacion()
      })

      await act(async () => {
        avisos.alCambiar?.(null)
        await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS * 2)
      })

      await expect(agrupada).resolves.toBeUndefined()
      expect(sincronizar).toHaveBeenCalledTimes(1)
    })

    it('al desmontar se limpia el temporizador', async () => {
      const { result, sincronizar, unmount } = await conSesion()
      await act(async () => {
        await result.current.pedirSincronizacion()
        void result.current.pedirSincronizacion()
      })

      unmount()
      await vi.advanceTimersByTimeAsync(INTERVALO_MINIMO_SINCRONIZACION_MS * 2)

      expect(sincronizar).toHaveBeenCalledTimes(1)
    })
  })

  it('useSincronizacion sin proveedor falla con un mensaje claro', () => {
    expect(() => renderHook(() => useSincronizacion())).toThrow('SincronizacionProvider')
  })
})
