import { Slot } from 'radix-ui'
import type { ButtonHTMLAttributes } from 'react'
import { FOCO, TRANSICION, unirClases } from './clases.ts'

export type VarianteBoton = 'principal' | 'secundario' | 'texto' | 'icono'

const BASE = unirClases(
  'inline-flex items-center justify-center gap-2 font-semibold',
  TRANSICION,
  FOCO,
  // Bloqueo para <button disabled> y para enlaces con aria-disabled (asChild).
  'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-borde disabled:text-texto-inactivo',
  'aria-disabled:pointer-events-none aria-disabled:border-transparent aria-disabled:bg-borde aria-disabled:text-texto-inactivo',
)

const GRANDE = 'h-boton rounded-boton px-5 text-cuerpo'

const VARIANTES: Record<VarianteBoton, string> = {
  principal: `${GRANDE} bg-acento text-sobre-acento hover:bg-acento/90`,
  secundario: `${GRANDE} border border-acento text-acento-texto hover:bg-acento-suave`,
  texto: 'h-tactil rounded-boton px-4 text-cuerpo text-acento-texto hover:bg-acento-suave',
  icono: 'size-tactil rounded-full border border-borde-fuerte bg-superficie text-texto hover:bg-acento-suave',
}

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton
  /** Pinta el hijo (por ejemplo, un enlace) con el aspecto del botón; `type` no se aplica al hijo. */
  asChild?: boolean
}

function evitarClic(evento: { preventDefault: () => void }) {
  evento.preventDefault()
}

/** Botón del sistema de diseño. `className` añade clases; no sustituye las de la variante. */
export function Boton({ variante = 'principal', asChild = false, className, type, disabled, ...props }: BotonProps) {
  if (asChild) {
    // Un enlace no tiene :disabled: se bloquea con aria-disabled, sin foco ni clics.
    const bloqueo = disabled ? { 'aria-disabled': true, tabIndex: -1, onClick: evitarClic } : {}
    return <Slot.Root className={unirClases(BASE, VARIANTES[variante], className)} {...props} {...bloqueo} />
  }
  const clases = unirClases(BASE, VARIANTES[variante], className)
  return <button type={type ?? 'button'} className={clases} disabled={disabled} {...props} />
}
