import { useCallback, useState } from 'react'
import { ErrorCaptura, iniciarCaptura, type MotivoFallo } from '../../audio/captura/captura.ts'
import { crearSeguidorTono, type SeguidorTono } from '../../audio/pitch/seguidor.ts'
import { useCaptura } from '../comun/useCaptura.ts'

/** La última nota se mantiene en pantalla este tiempo tras dejar de sonar, para que no parpadee entre lecturas. */
export const MANTENER_NOTA_MS = 1000

export type EstadoAfinador =
  | { fase: 'parado' }
  | { fase: 'pidiendo' }
  | { fase: 'escuchando'; hz: number | null }
  | { fase: 'error'; motivo: MotivoFallo }

/**
 * Escucha el micrófono para el afinador (P3): `empezar` pide permiso (solo al pulsar, nunca al abrir la pantalla)
 * y desde entonces da la frecuencia que suena. El ciclo del micrófono (soltarlo al salir, también si el permiso
 * llega después, y no abrir dos a la vez) es el de `useCaptura`.
 */
export function useAfinador(iniciar = iniciarCaptura, crearSeguidor = crearSeguidorTono) {
  const [estado, setEstado] = useState<EstadoAfinador>({ fase: 'parado' })
  const { abrir, soltar, montado } = useCaptura(iniciar)

  const empezar = useCallback(async () => {
    let seguidor: SeguidorTono | undefined
    let ultimaNotaMs = Number.NEGATIVE_INFINITY
    try {
      setEstado({ fase: 'pidiendo' })
      const abierta = await abrir((bloque) => seguidor?.anadir(bloque))
      // `null`: ya se estaba abriendo (doble clic) o se salió de la pantalla mientras tanto.
      if (!abierta) return
      seguidor = crearSeguidor(abierta.frecuenciaMuestreo, (tono) => {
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
      if (montado()) setEstado({ fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' })
    }
  }, [abrir, crearSeguidor, montado, soltar])

  return { estado, empezar }
}
