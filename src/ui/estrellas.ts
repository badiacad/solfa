import type { TFunction } from 'i18next'

/** Etiqueta accesible de las estrellas ("2 estrellas de 3"), en el idioma actual. */
export function etiquetaEstrellas(t: TFunction): (conseguidas: number) => string {
  return (conseguidas) => t('comun.estrellas', { count: conseguidas })
}
