import { createContext, useContext, useEffect } from 'react'

/** Aviso del acompañamiento que se pinta en la tarjeta de inicio (V4-D23). */
export interface AvisoInicio {
  texto: string
  alAceptar: () => void
}

export interface ContextoInicio {
  /** El aviso pendiente, si lo hay; `PantallaEmpezar` lo pinta encima de «Empezar». */
  aviso: AvisoInicio | null
  /** `PantallaEmpezar` avisa de que está en pantalla; devuelve la función que avisa de que se va. */
  registrarInicio: () => () => void
}

/** `null` fuera de una obra: sin acompañamiento no hay aviso. */
export const ContextoAvisoInicio = createContext<ContextoInicio | null>(null)

/** Para `PantallaEmpezar`: se da de alta mientras está montada y devuelve el aviso a pintar. */
export function useAvisoInicio(): AvisoInicio | null {
  const contexto = useContext(ContextoAvisoInicio)
  const registrar = contexto?.registrarInicio
  useEffect(() => registrar?.(), [registrar])
  return contexto?.aviso ?? null
}
