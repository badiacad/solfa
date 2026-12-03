import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { BaseSolfa } from '../data/base.ts'
import { CLAVE_ESTADO_SINCRONIZACION, type EstadoSincronizacion } from '../data/esquema.ts'
import { useBase } from '../data/BaseContexto.tsx'
import { marcarPendiente } from '../data/pendiente.ts'
import { leerConfiguracion, type ConfiguracionFirebase } from './configuracion.ts'
import { proveedorFirebase } from './firebase.ts'
import { clienteFirestore, type ClienteNube } from './nube.ts'
import { crearAgrupador, type Agrupador } from './agrupacion.ts'
import { crearSesion, FALLO_SESION, registrarFalloSesion, type Cuenta, type ProveedorSesion, type Sesion } from './sesion.ts'
import { candadoDelNavegador, crearSincronizador, type Candado, type ResultadoSincronizacion } from './sincronizar.ts'

/** Sin `.env` (o incompleto) la app funciona igual, sin cuenta. */
const CONFIGURACION = leerConfiguracion(import.meta.env)

export type EstadoSesion =
  | { fase: 'sinConfigurar' }
  | { fase: 'cargando' }
  /** No se pudo descargar o arrancar Firebase (sin conexión, por ejemplo). */
  | { fase: 'noDisponible' }
  | { fase: 'fuera' }
  | { fase: 'dentro'; cuenta: Cuenta }

export type SituacionSincronizacion =
  | { fase: 'inactiva' }
  | { fase: 'sincronizando' }
  | { fase: 'terminada'; resultado: ResultadoSincronizacion }

export interface SincronizacionContexto {
  estado: EstadoSesion
  /** La sesión falló al observarse (no al entrar o salir, que lo cuenta quien las pide). */
  fallo: boolean
  /** Entrar y salir; `null` mientras no hay Firebase. */
  obtenerSesion: () => Sesion | null
  sincronizacion: SituacionSincronizacion
  /** Lanza una sincronización si hay sesión; sin ella no hace nada. Nunca rechaza. */
  pedirSincronizacion: () => Promise<ResultadoSincronizacion | undefined>
}

/** Lo que el proveedor usa de fuera; se inyecta para probarlo sin Firebase. Deben ser estables entre renders. */
export interface DependenciasSincronizacionContexto {
  /** Si se pasa (también `null`, que es "sin configurar"), sustituye a la del `.env`. */
  configuracion: ConfiguracionFirebase | null
  cargarProveedor: (configuracion: ConfiguracionFirebase) => Promise<ProveedorSesion>
  crearNube: (configuracion: ConfiguracionFirebase) => ClienteNube
  /** Uno por sesión: la cola de la cuenta anterior no se reutiliza. */
  crearSincronizador: typeof crearSincronizador
  candado: Candado
  /** ¿Hay conexión? Sin ella no se intenta sincronizar (el guardado ya deja la marca `pendiente`). */
  enLinea: () => boolean
}

/** Intervalo mínimo entre dos sincronizaciones de la sesión; las peticiones de en medio se agrupan en una. */
export const INTERVALO_MINIMO_SINCRONIZACION_MS = 10_000

const navegadorEnLinea = () => typeof navigator === 'undefined' || navigator.onLine !== false
const ahoraMs = () => Date.now()
const temporizar = (alCumplir: () => void, ms: number) => {
  const temporizador = setTimeout(alCumplir, ms)
  return () => clearTimeout(temporizador)
}

/** Resultados tras los que reintentar solo empeora las cosas (reglas o cuota): no hay más automáticas en esa sesión. */
const CODIGOS_QUE_DETIENEN = new Set<string>(['permiso', 'cuota'])

/** La sincronización de la sesión abierta: su cola y su nube, cuántas hay en vuelo y su agrupación de peticiones. */
interface SincronizacionDeSesion {
  uid: string
  nube: ClienteNube
  sincronizador: ReturnType<typeof crearSincronizador>
  enVuelo: number
  /** Tras `permiso` o `cuota`: las peticiones se ignoran hasta el siguiente cambio de sesión. */
  detenida: boolean
  agrupador: Agrupador<ResultadoSincronizacion>
}

const sinRastro = (fila: EstadoSincronizacion | undefined) => fila?.ultimaSincronizacion === undefined && fila?.ultimoError === undefined

/**
 * Reinicia la fila de estado bajo el mismo candado que la sincronización, para no pisar una en curso: queda
 * `pendiente` (lo local aún no se ha subido a la cuenta que venga) y sin última sincronización ni error. Con
 * `soloConRastro` no hace nada si la fila no tiene ninguno de los dos. No rechaza.
 */
async function reiniciarEstado(base: BaseSolfa, candado: Candado, soloConRastro: boolean): Promise<void> {
  const reiniciar = () =>
    base.transaction('rw', base.sincronizacion, async () => {
      if (soloConRastro && sinRastro(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))) return
      const estado: EstadoSincronizacion = { clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: true, cambiadoEn: new Date().toISOString() }
      await base.sincronizacion.put(estado)
    })
  try {
    if (soloConRastro && sinRastro(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION))) return
    await candado(reiniciar)
  } catch (error) {
    // Sin candado (plazo vencido, por ejemplo) se reinicia igualmente, sin él: es peor dejar el rastro de la cuenta
    // anterior. Solo se registra el código del fallo, sin datos.
    registrarFalloSesion('No se ha podido reiniciar la sincronización bajo el candado', error)
    try {
      await reiniciar()
    } catch {
      // Sin base no hay nada que reiniciar; la siguiente sincronización recalcula el estado.
    }
  }
}

const Contexto = createContext<SincronizacionContexto | null>(null)

interface EntradaSesionObservada {
  configuracion: ConfiguracionFirebase | null
  cargarProveedor: DependenciasSincronizacionContexto['cargarProveedor']
  /** Se llama de forma síncrona en cada aviso de Firebase, antes de actualizar el estado de React. */
  alCambiarUsuario: (uid: string | null) => void
}

/** Carga Firebase (si hay configuración) y observa la sesión; da de baja el observador al desmontar. */
function useSesionObservada({ configuracion, cargarProveedor, alCambiarUsuario }: EntradaSesionObservada) {
  const [estado, setEstado] = useState<EstadoSesion>(configuracion ? { fase: 'cargando' } : { fase: 'sinConfigurar' })
  /** `undefined` hasta saber si hay sesión; el `uid` no sale del proveedor (ni a pantalla ni al contexto). */
  const [uid, setUid] = useState<string | null | undefined>(undefined)
  const [fallo, setFallo] = useState(false)
  const sesion = useRef<Sesion | null>(null)
  const avisarCambio = useRef(alCambiarUsuario)
  avisarCambio.current = alCambiarUsuario

  useEffect(() => {
    if (!configuracion) return
    // Si se desmonta antes de que cargue Firebase, esa carga no se suscribe y no deja un observador sin baja.
    let activo = true
    let dejarDeObservar: (() => void) | undefined
    cargarProveedor(configuracion).then(
      (proveedor) => {
        if (!activo) return
        const nueva = crearSesion(proveedor)
        sesion.current = nueva
        try {
          dejarDeObservar = nueva.observar(
            (usuario) => {
              if (!activo) return
              const nuevoUid = usuario?.uid ?? null
              avisarCambio.current(nuevoUid)
              setUid(nuevoUid)
              setFallo(false)
              setEstado(usuario ? { fase: 'dentro', cuenta: usuario.cuenta } : { fase: 'fuera' })
            },
            (error) => {
              if (!activo) return
              registrarFalloSesion(FALLO_SESION, error)
              setFallo(true)
              // Si falla antes de saber si hay sesión, no se queda en "Comprobando…".
              setEstado((previo) => (previo.fase === 'cargando' ? { fase: 'noDisponible' } : previo))
            },
          )
        } catch (error) {
          registrarFalloSesion(FALLO_SESION, error)
          setEstado({ fase: 'noDisponible' })
        }
      },
      (error: unknown) => {
        registrarFalloSesion('No se ha podido cargar Firebase', error)
        if (activo) setEstado({ fase: 'noDisponible' })
      },
    )
    return () => {
      activo = false
      dejarDeObservar?.()
      sesion.current = null
    }
  }, [configuracion, cargarProveedor])

  const obtenerSesion = useCallback(() => sesion.current, [])
  return { estado, uid, fallo, obtenerSesion }
}

/**
 * Sesión de Google y sincronización desde el arranque de la app (V3-D11). Firebase solo se descarga si hay
 * configuración. Al salir de la cuenta o cambiar de `uid` se corta la sincronización de la cuenta anterior (la que
 * espera se descarta y la que corre deja de ser vigente), se reinicia la fila `sincronizacion` (bajo el candado de la
 * sincronización) y se crea un sincronizador nuevo; el progreso local no se toca (V3-D2).
 */
export function SincronizacionProvider({
  children,
  dependencias,
}: {
  children: ReactNode
  dependencias?: Partial<DependenciasSincronizacionContexto>
}) {
  const base = useBase()
  const configuracion = dependencias && 'configuracion' in dependencias ? (dependencias.configuracion ?? null) : CONFIGURACION
  const cargarProveedor = dependencias?.cargarProveedor ?? proveedorFirebase
  const crearNube = dependencias?.crearNube ?? clienteFirestore
  const nuevoSincronizador = dependencias?.crearSincronizador ?? crearSincronizador
  const candado = dependencias?.candado ?? candadoDelNavegador
  const enLinea = dependencias?.enLinea ?? navegadorEnLinea

  const [sincronizacion, setSincronizacion] = useState<SituacionSincronizacion>({ fase: 'inactiva' })
  const actual = useRef<SincronizacionDeSesion | null>(null)
  const uidPrevio = useRef<string | null | undefined>(undefined)

  /** Síncrono, en el aviso de Firebase: la sesión que se va deja de ser la actual antes de que React renderice. */
  const cortarSiCambia = useCallback((uid: string | null) => {
    const deSesion = actual.current
    if (!deSesion || deSesion.uid === uid) return
    actual.current = null
    deSesion.agrupador.cancelar()
    deSesion.sincronizador.descartar()
  }, [])

  const { estado, uid, fallo, obtenerSesion } = useSesionObservada({ configuracion, cargarProveedor, alCambiarUsuario: cortarSiCambia })

  const sincronizarAhora = useCallback(
    async (deSesion: SincronizacionDeSesion) => {
      deSesion.enVuelo += 1
      setSincronizacion({ fase: 'sincronizando' })
      const vigente = () => actual.current === deSesion
      const resultado = await deSesion.sincronizador.sincronizar({ base, nube: deSesion.nube, uid: deSesion.uid, vigente })
      deSesion.enVuelo -= 1
      if (resultado.resultado === 'error' && resultado.codigo !== undefined && CODIGOS_QUE_DETIENEN.has(resultado.codigo)) {
        deSesion.detenida = true
        deSesion.agrupador.cancelar()
      }
      // Si la sesión ya no es esta (salió o cambió de cuenta), su resultado no se enseña.
      if (actual.current === deSesion && deSesion.enVuelo === 0) setSincronizacion({ fase: 'terminada', resultado })
      return resultado
    },
    [base],
  )

  /**
   * Sin conexión la petición no se intenta, pero se deja la fila `pendiente` (si la sesión sigue vigente) para que el
   * disparador `online` la recoja. Tras `permiso`/`cuota` se ignora. Si no, la primera sale al momento y las seguidas
   * se agrupan. La marca no hace rechazar: si falla, el guardado local o la siguiente sincronización la recalculan.
   */
  const pedirDe = useCallback(
    async (deSesion: SincronizacionDeSesion) => {
      if (deSesion.detenida) return undefined
      if (!enLinea()) {
        try {
          await candado(() =>
            base.transaction('rw', base.sincronizacion, async () => {
              if (actual.current === deSesion) await marcarPendiente(base, new Date())
            }),
          )
        } catch {
          // Sin candado o sin base no se puede marcar; no impide nada más.
        }
        return undefined
      }
      return deSesion.agrupador.pedir()
    },
    [enLinea, base, candado],
  )

  useEffect(() => {
    if (uid === undefined || !configuracion) return
    const anterior = uidPrevio.current
    uidPrevio.current = uid
    // Si antes hubo una sesión (salió o es otra cuenta) se empieza de cero, tras la sincronización en curso. Si la
    // sesión caducó con la app cerrada (no había datos y ahora no hay cuenta), solo si la fila guarda rastro de ella.
    if (anterior != null && anterior !== uid) void reiniciarEstado(base, candado, false)
    else if (uid === null && anterior === undefined) void reiniciarEstado(base, candado, true)
    if (uid === null) return
    const deSesion: SincronizacionDeSesion = {
      uid,
      nube: crearNube(configuracion),
      sincronizador: nuevoSincronizador(candado),
      enVuelo: 0,
      detenida: false,
      agrupador: crearAgrupador({ intervaloMs: INTERVALO_MINIMO_SINCRONIZACION_MS, ahora: ahoraMs, temporizar, ejecutar: () => sincronizarAhora(deSesion) }),
    }
    actual.current = deSesion
    // Al entrar, o al arrancar con la sesión ya abierta (V3-D2), sin que nadie lo pida.
    void pedirDe(deSesion).catch(() => undefined)
    return () => {
      if (actual.current === deSesion) actual.current = null
      deSesion.agrupador.cancelar()
      deSesion.sincronizador.descartar()
      // Sin cambio si ya estaba inactiva: no provoca otro render.
      setSincronizacion((previo) => (previo.fase === 'inactiva' ? previo : { fase: 'inactiva' }))
    }
  }, [uid, configuracion, base, crearNube, nuevoSincronizador, candado, sincronizarAhora, pedirDe])

  const pedirSincronizacion = useCallback(async () => {
    const deSesion = actual.current
    return deSesion ? pedirDe(deSesion) : undefined
  }, [pedirDe])

  const valor = useMemo(
    () => ({ estado, fallo, obtenerSesion, sincronizacion, pedirSincronizacion }),
    [estado, fallo, obtenerSesion, sincronizacion, pedirSincronizacion],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

/** Como `useSincronizacion`, pero sin proveedor devuelve `null` en lugar de lanzar. */
export function useSincronizacionOpcional(): SincronizacionContexto | null {
  return useContext(Contexto)
}

export function useSincronizacion(): SincronizacionContexto {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useSincronizacion necesita un SincronizacionProvider por encima')
  return contexto
}
