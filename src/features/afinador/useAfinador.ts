import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorCaptura, iniciarCaptura, type Captura, type MotivoFallo } from '../../audio/captura/captura.ts'
import { crearSeguidorTono, type SeguidorTono } from '../../audio/pitch/seguidor.ts'

/** La última nota se mantiene en pantalla este tiempo tras dejar de sonar, para que no parpadee entre lecturas. */
export const MANTENER_NOTA_MS = 1000

export type EstadoAfinador =
  | { fase: 'parado' }
  | { fase: 'pidiendo' }
  | { fase: 'escuchando'; hz: number | null }
  | { fase: 'error'; motivo: MotivoFallo }

/**
 * Escucha el micrófono para el afinador (P3): `empezar` pide permiso (solo al pulsar, nunca al abrir la pantalla)
 * y desde entonces da la frecuencia que suena. Al salir de la pantalla se suelta el micrófono, también si el
 * permiso llega después de salir.
 */
export function useAfinador(iniciar = iniciarCaptura, crearSeguidor = crearSeguidorTono) {
  const [estado, setEstado] = useState<EstadoAfinador>({ fase: 'parado' })
  const captura = useRef<Captura | null>(null)
  const montado = useRef(false)
  const pidiendo = useRef(false)

  const soltar = useCallback(() => {
    void captura.current?.detener().catch(() => {})
    captura.current = null
  }, [])

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
      soltar()
    }
  }, [soltar])

  const empezar = useCallback(async () => {
    if (pidiendo.current) return
    pidiendo.current = true
    soltar()
    setEstado({ fase: 'pidiendo' })
    let seguidor: SeguidorTono | undefined
    let ultimaNotaMs = Number.NEGATIVE_INFINITY
    try {
      captura.current = await iniciar((bloque) => seguidor?.anadir(bloque))
      if (!montado.current) {
        soltar()
        return
      }
      seguidor = crearSeguidor(captura.current.frecuenciaMuestreo, (tono) => {
        const ahora = performance.now()
        if (tono) {
          ultimaNotaMs = ahora
          setEstado({ fase: 'escuchando', hz: tono.hz })
        } else if (ahora - ultimaNotaMs > MANTENER_NOTA_MS) {
          setEstado((previo) => (previo.fase === 'escuchando' && previo.hz === null ? previo : { fase: 'escuchando', hz: null }))
        }
      })
      setEstado({ fase: 'escuchando', hz: null })
    } catch (error) {
      soltar()
      if (montado.current) setEstado({ fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' })
    } finally {
      pidiendo.current = false
    }
  }, [iniciar, crearSeguidor, soltar])

  return { estado, empezar }
}
