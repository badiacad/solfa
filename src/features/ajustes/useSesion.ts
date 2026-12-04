import { useCallback, useEffect, useRef, useState } from 'react'
import { FALLO_SESION, registrarFalloSesion, type Sesion } from '../../sync/sesion.ts'
import { useSincronizacion, type EstadoSesion } from '../../sync/SincronizacionContexto.tsx'

export type { EstadoSesion }

/**
 * Cuenta de Google en Ajustes (R5, S8): entrar y salir sobre la sesión compartida que observa el
 * `SincronizacionProvider` desde el arranque; el hook no crea otra.
 */
export function useSesion() {
  const { estado, fallo: falloObservando, obtenerSesion } = useSincronizacion()
  const [ocupado, setOcupado] = useState(false)
  const [falloAccion, setFalloAccion] = useState(false)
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

  const ejecutar = useCallback(
    async (accion: (actual: Sesion) => Promise<unknown>) => {
      const actual = obtenerSesion()
      if (!actual || enCurso.current) return
      enCurso.current = true
      setOcupado(true)
      setFalloAccion(false)
      try {
        await accion(actual)
      } catch (error) {
        registrarFalloSesion(FALLO_SESION, error)
        if (montado.current) setFalloAccion(true)
      } finally {
        enCurso.current = false
        if (montado.current) setOcupado(false)
      }
    },
    [obtenerSesion],
  )

  const entrar = useCallback(() => ejecutar((actual) => actual.entrar()), [ejecutar])
  const salir = useCallback(() => ejecutar((actual) => actual.salir()), [ejecutar])

  return { estado, ocupado, fallo: falloAccion || falloObservando, entrar, salir }
}
