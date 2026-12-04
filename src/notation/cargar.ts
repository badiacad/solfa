import type { AlphaTabApi } from '@coderline/alphatab'

/** Lo que `Partitura` necesita de alphaTab: la clase de la API y la URL de la fuente de notación. */
export interface MotorAlphaTab {
  AlphaTabApi: typeof AlphaTabApi
  fuenteNotacion: string
}

/**
 * alphaTab (chunk aparte de ≈1,3 MB, más Bravura ≈0,3 MB) sale del bundle principal, pero entra en la precaché a
 * propósito (V4-D5): la partitura funciona sin conexión desde la instalación.
 * La fuente Bravura va con `?url`: Vite la copia a `assets/` con hash y la precaché (woff2) la guarda.
 */
export async function cargarAlphaTab(): Promise<MotorAlphaTab> {
  const [alphaTab, fuente] = await Promise.all([import('@coderline/alphatab'), import('@coderline/alphatab/font/Bravura.woff2?url')])
  return { AlphaTabApi: alphaTab.AlphaTabApi, fuenteNotacion: fuente.default }
}
