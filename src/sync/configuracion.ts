/** Configuración web de Firebase que necesita el inicio de sesión (tech-stack.md §7). */
export interface ConfiguracionFirebase {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

/** Variables de entorno tal como las da Vite (`import.meta.env`). */
export type Entorno = Readonly<Record<string, unknown>>

const VARIABLES = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const satisfies Record<keyof ConfiguracionFirebase, string>

/** La configuración si están todas las variables con valor; si falta alguna, `null` (la app funciona sin cuenta). */
export function leerConfiguracion(entorno: Entorno): ConfiguracionFirebase | null {
  const valores: Partial<ConfiguracionFirebase> = {}
  for (const [campo, variable] of Object.entries(VARIABLES) as [keyof ConfiguracionFirebase, string][]) {
    const valor = entorno[variable]
    if (typeof valor !== 'string' || valor.trim() === '') return null
    valores[campo] = valor.trim()
  }
  return valores as ConfiguracionFirebase
}
