import { useTranslation } from 'react-i18next'

/** Nombres de las 12 notas (Do, Do♯…) en el idioma actual, para `nombreNota`. */
export function useNombresNotas(): string[] {
  const { t } = useTranslation()
  return t('notas.nombres', { returnObjects: true }) as string[]
}
