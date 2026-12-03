import { useCallback } from 'react'
import { ErrorCaptura, type Captura, type MotivoFallo } from '../../audio/captura/captura.ts'
import { crearOyente, type Oyente } from '../../juego/oyente.ts'
import { useCaptura } from '../comun/useCaptura.ts'

type AlNota = Parameters<typeof crearOyente>[1]

interface Arranque<T> {
  /** Cada nota oída, ya con la pista en marcha. */
  alNota: AlNota
  /**
   * Lo que se prepara mientras carga el oyente (p. ej. leer la calibración). Si lanza, el arranque falla como si
   * fallara el micrófono: quien no quiera eso, que capture su error.
   */
  preparar: (captura: Captura) => Promise<T>
  /** Con el oyente listo: crea el motor. Desde aquí se oyen las notas. */
  iniciar: (captura: Captura, preparado: T) => void
}

/**
 * Arranque común de práctica y actuación: micrófono → oyente (aubio + pitchy) → motor. La pista arranca cuando ya
 * se puede oír, así que ninguna nota se pierde en la espera. Si falla al abrir o llega un bloque roto (no puede
 * seguir llegando cada 5 ms), se suelta el micrófono y se avisa con `alError`.
 */
export function useArranque(alError: (motivo: MotivoFallo) => void) {
  const { abrir, soltar, actual, montado } = useCaptura()

  const arrancar = useCallback(
    async <T>({ alNota, preparar, iniciar }: Arranque<T>): Promise<void> => {
      let oyente: Oyente | undefined
      try {
        const abierta = await abrir((bloque, inicioS) => {
          try {
            oyente?.anadir(bloque, inicioS)
          } catch {
            oyente = undefined
            soltar()
            if (montado()) alError('otro')
          }
        })
        if (!abierta) return
        const [listo, preparado] = await Promise.all([crearOyente(abierta.frecuenciaMuestreo, alNota), preparar(abierta)])
        if (!montado()) return
        iniciar(abierta, preparado)
        oyente = listo
      } catch (error) {
        soltar()
        if (montado()) alError(error instanceof ErrorCaptura ? error.motivo : 'otro')
      }
    },
    [abrir, soltar, montado, alError],
  )

  return { arrancar, soltar, actual, montado }
}
