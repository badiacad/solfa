import type { Ajustes } from '../data/ajustes.ts'

/**
 * Fija el tema en `data-tema` del elemento raíz (U2): claro u oscuro lo imponen;
 * en automático se quita el atributo y el CSS sigue al dispositivo (src/ui/theme.css).
 */
export function aplicarTema(raiz: { dataset: DOMStringMap }, tema: Ajustes['tema'] | undefined): void {
  if (tema === 'claro' || tema === 'oscuro') raiz.dataset.tema = tema
  else delete raiz.dataset.tema
}

/**
 * Avisa cuando cambia el tema: el atributo `data-tema` de <html> o el esquema de colores del dispositivo.
 * Devuelve la función que deja de avisar.
 */
export function alCambiarTema(alCambiar: () => void): () => void {
  const observador = new MutationObserver(alCambiar)
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
  const consulta = window.matchMedia('(prefers-color-scheme: dark)')
  consulta.addEventListener('change', alCambiar)
  return () => {
    observador.disconnect()
    consulta.removeEventListener('change', alCambiar)
  }
}
