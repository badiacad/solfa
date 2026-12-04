import { useTranslation } from 'react-i18next'
import { idiomaEnUso } from '../i18n/idiomas.ts'
import { textosObra as textosObraEnIdioma, type TextosObra } from './textos.ts'

/** Títulos y autores de las obras en el idioma que se ve en la app; se vuelven a pintar al cambiar de idioma. */
export function useTextosObras() {
  const { i18n } = useTranslation()
  const idioma = idiomaEnUso(i18n)
  return { textosObra: (nombre: string): TextosObra | undefined => textosObraEnIdioma(nombre, idioma) }
}
