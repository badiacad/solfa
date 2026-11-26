import { createContext, useContext, type ReactNode } from 'react'
import type { BaseSolfa } from './base.ts'

const ContextoBase = createContext<BaseSolfa | null>(null)

/** Da acceso a la base local a toda la app; la crea `main.tsx` (sin instancia global). */
export function ProveedorBase({ base, children }: { base: BaseSolfa; children: ReactNode }) {
  return <ContextoBase.Provider value={base}>{children}</ContextoBase.Provider>
}

export function useBase(): BaseSolfa {
  const base = useContext(ContextoBase)
  if (!base) throw new Error('useBase necesita un ProveedorBase por encima')
  return base
}
