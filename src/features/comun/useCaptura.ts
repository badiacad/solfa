import { useCallback, useEffect, useRef } from 'react'
import { iniciarCaptura, type AlBloque, type Captura } from '../../audio/captura/captura.ts'

/**
 * Ciclo de vida de la captura del micrófono en una pantalla: la abre al pedirlo (nunca al montar), la suelta al
 * salir (también si el permiso llega después de salir) y no abre dos a la vez.
 * El afinador y la calibración tienen su propia copia de este ciclo; pasarlos aquí es deuda (V1.22f).
 */
export function useCaptura(iniciar: (alBloque: AlBloque) => Promise<Captura> = iniciarCaptura) {
  const captura = useRef<Captura | null>(null)
  const montado = useRef(false)
  const abriendo = useRef(false)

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

  /** Abre el micrófono; `null` si ya se estaba abriendo o si se salió de la pantalla mientras tanto. Lanza si falla. */
  const abrir = useCallback(
    async (alBloque: AlBloque): Promise<Captura | null> => {
      if (abriendo.current) return null
      abriendo.current = true
      try {
        soltar()
        const nueva = await iniciar(alBloque)
        if (!montado.current) {
          void nueva.detener().catch(() => {})
          return null
        }
        captura.current = nueva
        return nueva
      } finally {
        abriendo.current = false
      }
    },
    [iniciar, soltar],
  )

  const actual = useCallback(() => captura.current, [])
  const estaMontado = useCallback(() => montado.current, [])
  return { abrir, soltar, actual, montado: estaMontado }
}
