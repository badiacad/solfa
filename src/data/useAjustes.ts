import { useLiveQuery } from 'dexie-react-hooks'
import { ajustesPorDefecto, leerAjustes, type Ajustes } from './ajustes.ts'
import { useBase } from './BaseContexto.tsx'

/**
 * Ajustes actuales, que se actualizan solos al cambiar; `undefined` mientras se leen la primera vez.
 * Si la base no se puede leer, se usan los valores por defecto para que la app no se quede en blanco.
 */
export function useAjustes(): Ajustes | undefined {
  const base = useBase()
  return useLiveQuery(() => leerAjustes(base).catch(() => ajustesPorDefecto()), [base])
}
