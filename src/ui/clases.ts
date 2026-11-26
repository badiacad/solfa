/** Transición corta del sistema de diseño (U8). */
export const TRANSICION = 'transition-colors duration-[var(--duracion-rapida)] ease-solfa'

/** Anillo de foco visible para teclado (U7). */
export const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento'

/** Une clases de Tailwind ignorando las vacías o desactivadas. */
export function unirClases(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(' ')
}
