/** Configuración web de Firebase que necesita el inicio de sesión (tech-stack.md §7). */
export interface ConfiguracionFirebase {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

/** Variables de entorno tal como las da Vite (`import.meta.env`). */
export type Entorno = Readonly<Record<string, unknown>>

/** El valor de `variable` sin espacios en los extremos, o `null` si falta, está vacía o no es texto. */
function valorDe(entorno: Entorno, variable: string): string | null {
  const valor = entorno[variable]
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null
}

/** La configuración si están todas las variables con valor; si falta alguna, `null` (la app funciona sin cuenta). */
export function leerConfiguracion(entorno: Entorno): ConfiguracionFirebase | null {
  const apiKey = valorDe(entorno, 'VITE_FIREBASE_API_KEY')
  const authDomain = valorDe(entorno, 'VITE_FIREBASE_AUTH_DOMAIN')
  const projectId = valorDe(entorno, 'VITE_FIREBASE_PROJECT_ID')
  const appId = valorDe(entorno, 'VITE_FIREBASE_APP_ID')
  return apiKey && authDomain && projectId && appId ? { apiKey, authDomain, projectId, appId } : null
}
