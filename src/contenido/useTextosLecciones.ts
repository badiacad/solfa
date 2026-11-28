import { useTranslation } from 'react-i18next'
import { idiomaEnUso } from '../i18n/idiomas.ts'
import { nombreEjercicio as nombreEjercicioEnIdioma, textosLeccion as textosLeccionEnIdioma, type TextosLeccion } from './textos.ts'

/** Textos de las lecciones en el idioma que se ve en la app; se vuelven a pintar al cambiar de idioma. */
export function useTextosLecciones() {
  const { i18n } = useTranslation()
  const idioma = idiomaEnUso(i18n)
  return {
    textosLeccion: (id: string): TextosLeccion | undefined => textosLeccionEnIdioma(id, idioma),
    nombreEjercicio: (leccion: string, ejercicio: string): string => nombreEjercicioEnIdioma(leccion, ejercicio, idioma),
  }
}
