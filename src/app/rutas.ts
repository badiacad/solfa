import { useEffect, useState } from 'react'

/**
 * Rutas de la app por hash (`#/temario`), sin dependencia de enrutado: funcionan igual instalada,
 * sin conexión y en Cloudflare Pages sin reglas de reescritura.
 */
export const SECCIONES = ['inicio', 'temario', 'repertorio', 'herramientas', 'progreso'] as const
export type Seccion = (typeof SECCIONES)[number]

export const PANTALLAS = [...SECCIONES, 'ajustes'] as const
export type Pantalla = (typeof PANTALLAS)[number]

export const PANTALLA_INICIAL: Pantalla = 'inicio'

/** Pantalla de un hash; uno vacío o desconocido lleva al inicio. */
export function pantallaDeHash(hash: string): Pantalla {
  const nombre = hash.replace(/^#\/?/, '').split('/')[0] ?? ''
  return (PANTALLAS as readonly string[]).includes(nombre) ? (nombre as Pantalla) : PANTALLA_INICIAL
}

export function hashDe(pantalla: Pantalla): string {
  return `#/${pantalla}`
}

/** Pantalla actual; cambia al navegar con enlaces `href={hashDe(...)}` o con atrás y adelante. */
export function usePantalla(): Pantalla {
  const [pantalla, setPantalla] = useState<Pantalla>(() =>
    typeof window === 'undefined' ? PANTALLA_INICIAL : pantallaDeHash(window.location.hash),
  )
  useEffect(() => {
    const alCambiar = () => setPantalla(pantallaDeHash(window.location.hash))
    window.addEventListener('hashchange', alCambiar)
    alCambiar() // por si el hash cambió entre el primer pintado y este efecto
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  return pantalla
}
