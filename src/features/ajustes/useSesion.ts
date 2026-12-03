import { useCallback, useEffect, useRef, useState } from 'react'
import { leerConfiguracion, type ConfiguracionFirebase } from '../../sync/configuracion.ts'
import { proveedorFirebase } from '../../sync/firebase.ts'
import { codigoDe, crearSesion, type Cuenta, type ProveedorSesion, type Sesion } from '../../sync/sesion.ts'

/** Sin `.env` (o incompleto) la app funciona igual, sin cuenta. */
const CONFIGURACION = leerConfiguracion(import.meta.env)

export type EstadoSesion =
  | { fase: 'sinConfigurar' }
  | { fase: 'cargando' }
  /** No se pudo descargar o arrancar Firebase (sin conexión, por ejemplo). */
  | { fase: 'noDisponible' }
  | { fase: 'fuera' }
  | { fase: 'dentro'; cuenta: Cuenta }

const FALLO_SESION = 'Fallo en la sesión de Google'

/** Solo el código: el error de Firebase puede llevar el correo de la cuenta (`customData.email`). */
function registrar(mensaje: string, error: unknown) {
  console.error(mensaje, codigoDe(error) ?? 'sin código')
}

/** Lo que el hook usa de fuera; se inyecta para probarlo sin Firebase. */
export interface DependenciasSesion {
  /** Si se pasa (también `null`, que es "sin configurar"), sustituye a la del `.env`. */
  configuracion: ConfiguracionFirebase | null
  cargarProveedor: (configuracion: ConfiguracionFirebase) => Promise<ProveedorSesion>
}

/**
 * Cuenta de Google en Ajustes (R5, S8): solo entrar y salir; no se sincroniza nada. Firebase se descarga al
 * montar la sección y avisa de cada cambio de sesión, también al volver de la redirección.
 */
export function useSesion(dependencias?: Partial<DependenciasSesion>) {
  const configuracion = dependencias && 'configuracion' in dependencias ? (dependencias.configuracion ?? null) : CONFIGURACION
  const cargarProveedor = dependencias?.cargarProveedor ?? proveedorFirebase
  const [estado, setEstado] = useState<EstadoSesion>(configuracion ? { fase: 'cargando' } : { fase: 'sinConfigurar' })
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)
  const sesion = useRef<Sesion | null>(null)
  const montado = useRef(false)
  /** Evita dos inicios de sesión a la vez (doble clic antes de que el botón se desactive). */
  const enCurso = useRef(false)

  // `montado` lo usan las acciones (entrar, salir), que pueden acabar después de salir de la pantalla.
  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  useEffect(() => {
    if (!configuracion) return
    // Cada montaje tiene su marca: si se sale (o React monta dos veces en desarrollo) antes de que cargue
    // Firebase, esa carga no se suscribe y no deja un observador sin baja.
    let activo = true
    let dejarDeObservar: (() => void) | undefined
    cargarProveedor(configuracion).then(
      (proveedor) => {
        if (!activo) return
        const nueva = crearSesion(proveedor)
        sesion.current = nueva
        try {
          dejarDeObservar = nueva.observar(
            (cuenta) => activo && setEstado(cuenta ? { fase: 'dentro', cuenta } : { fase: 'fuera' }),
            (error) => {
              if (!activo) return
              registrar(FALLO_SESION, error)
              setFallo(true)
              // Si falla antes de saber si hay sesión, no se queda en "Comprobando…".
              setEstado((previo) => (previo.fase === 'cargando' ? { fase: 'noDisponible' } : previo))
            },
          )
        } catch (error) {
          registrar(FALLO_SESION, error)
          setEstado({ fase: 'noDisponible' })
        }
      },
      (error: unknown) => {
        registrar('No se ha podido cargar Firebase', error)
        if (activo) setEstado({ fase: 'noDisponible' })
      },
    )
    return () => {
      activo = false
      dejarDeObservar?.()
      sesion.current = null
    }
  }, [configuracion, cargarProveedor])

  const ejecutar = useCallback(async (accion: (actual: Sesion) => Promise<unknown>) => {
    const actual = sesion.current
    if (!actual || enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setFallo(false)
    try {
      await accion(actual)
    } catch (error) {
      registrar(FALLO_SESION, error)
      if (montado.current) setFallo(true)
    } finally {
      enCurso.current = false
      if (montado.current) setOcupado(false)
    }
  }, [])

  const entrar = useCallback(() => ejecutar((actual) => actual.entrar()), [ejecutar])
  const salir = useCallback(() => ejecutar((actual) => actual.salir()), [ejecutar])

  return { estado, ocupado, fallo, entrar, salir }
}
