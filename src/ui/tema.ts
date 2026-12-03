import type { Ajustes } from '../data/ajustes.ts'

/**
 * Fija el tema en `data-tema` del elemento raíz (U2): claro u oscuro lo imponen;
 * en automático se quita el atributo y el CSS sigue al dispositivo (src/ui/theme.css).
 */
export function aplicarTema(raiz: { dataset: DOMStringMap }, tema: Ajustes['tema'] | undefined): void {
  if (tema === 'claro' || tema === 'oscuro') raiz.dataset.tema = tema
  else delete raiz.dataset.tema
}
