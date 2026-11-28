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

/** Solo el código: el error de Firebase puede llevar el correo de la cuenta (`customData.email`). */
function registrar(mensaje: string, error: unknown) {
  console.error(mensaje, codigoDe(error) ?? 'sin código')
}

/** Lo que el hook usa de fuera; se inyecta para probarlo sin Firebase. */
export interface DependenciasSesion {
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

  useEffect(() => {
    montado.current = true
    const salirDePantalla = () => {
      montado.current = false
    }
    if (!configuracion) return salirDePantalla
    let dejarDeObservar: (() => void) | undefined
    const avisarFallo = (error: unknown) => {
      registrar('Fallo en la sesión de Google', error)
      if (montado.current) setFallo(true)
    }
    cargarProveedor(configuracion).then(
      (proveedor) => {
        if (!montado.current) return
        sesion.current = crearSesion(proveedor)
        dejarDeObservar = sesion.current.observar(
          (cuenta) => montado.current && setEstado(cuenta ? { fase: 'dentro', cuenta } : { fase: 'fuera' }),
          avisarFallo,
        )
      },
      (error: unknown) => {
        registrar('No se ha podido cargar Firebase', error)
        if (montado.current) setEstado({ fase: 'noDisponible' })
      },
    )
    return () => {
      salirDePantalla()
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
      registrar('Fallo en la sesión de Google', error)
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
