import i18next, { type BackendModule, type i18n } from 'i18next'
import DetectorDeIdioma from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

/** Idiomas de la app (P4). El primero es el de respaldo. */
export const IDIOMAS = ['es', 'ca', 'en'] as const
export type Idioma = (typeof IDIOMAS)[number]
export const IDIOMA_POR_DEFECTO: Idioma = 'es'

/** Espacios de nombres de textos; cada uno es un fichero `locales/<idioma>/<espacio>.json`. */
export const ESPACIOS = ['comun'] as const

/** Carga cada idioma solo cuando hace falta (S10); Vite lo empaqueta y la PWA lo guarda sin conexión. */
const cargarTextos: BackendModule = {
  type: 'backend',
  init() {},
  read(idioma, espacio, terminar) {
    import(`../../locales/${idioma}/${espacio}.json`).then(
      (modulo: { default: Record<string, unknown> }) => terminar(null, modulo.default),
      (error: unknown) => terminar(error instanceof Error ? error.message : String(error), false),
    )
  },
}

function marcarIdiomaEnDocumento(idioma: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = idioma
  }
}

/** Primer idioma de la cadena de la instancia cuyos textos se han cargado de verdad. */
export function idiomaEnUso(instancia: i18n): string {
  return instancia.languages.find((idioma) => instancia.hasResourceBundle(idioma, ESPACIOS[0])) ?? IDIOMA_POR_DEFECTO
}

/**
 * Prepara las traducciones y espera al idioma inicial antes de pintar.
 * Sin `idioma`, lo detecta del navegador. Acepta cualquier etiqueta: una regional (ca-ES) usa su idioma
 * y una que no está en IDIOMAS cae al español.
 */
export async function iniciarIdiomas(idioma?: string): Promise<i18n> {
  const instancia = i18next.createInstance()
  // Si un idioma no se pudo cargar, i18next muestra el de respaldo: <html lang> marca el que se ve.
  instancia.on('languageChanged', () => marcarIdiomaEnDocumento(idiomaEnUso(instancia)))
  await instancia
    .use(cargarTextos)
    .use(DetectorDeIdioma)
    .use(initReactI18next)
    .init({
      lng: idioma,
      supportedLngs: IDIOMAS,
      fallbackLng: IDIOMA_POR_DEFECTO,
      load: 'languageOnly',
      ns: ESPACIOS,
      defaultNS: ESPACIOS[0],
      detection: { order: ['navigator'], caches: [] },
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    })
  return instancia
}
