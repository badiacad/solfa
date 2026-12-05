import { useEffect, useState } from 'react'
import { tipoDeId } from '../contenido/ids.ts'

/**
 * Rutas de la app por hash (`#/temario`, `#/leccion/gtr.g1.l03`), sin dependencia de enrutado: funcionan igual
 * instalada, sin conexión y en Cloudflare Pages sin reglas de reescritura.
 */
export const SECCIONES = ['inicio', 'temario', 'repertorio', 'herramientas', 'progreso'] as const
export type Seccion = (typeof SECCIONES)[number]

export const PANTALLAS = [...SECCIONES, 'ajustes', 'calibracion', 'leccion', 'prueba', 'juego', 'obra'] as const
export type Pantalla = (typeof PANTALLAS)[number]

export const PANTALLA_INICIAL: Pantalla = 'inicio'

export interface Ruta {
  pantalla: Pantalla
  /** Id de la lección, solo en `leccion` (validado con la forma de M1). */
  leccion?: string
  /** Id de la prueba de nivel, solo en `prueba` (validado con la forma de M1). */
  prueba?: string
  /** Id de la obra, solo en `obra` (validado con la forma de M1). */
  obra?: string
  /** Id del ejercicio o de la obra que se toca, solo en `juego`. */
  ejercicio?: string
  /** Solo en `juego`: abrir directamente en actuación (al pasar al siguiente ejercicio desde un resultado). */
  actuacion?: boolean
  /** Solo en `juego`: el ejercicio se toca desde la prueba de nivel (siempre actuación, sin bloqueo por lección). */
  modoPrueba?: boolean
}

const SEGMENTO_ACTUACION = 'actuacion'
const SEGMENTO_PRUEBA = 'prueba'

const RUTA_INICIAL: Ruta = { pantalla: PANTALLA_INICIAL }

/** Ruta de un hash; uno vacío, desconocido o con un id de lección no válido lleva al inicio o al temario. */
export function rutaDeHash(hash: string): Ruta {
  const [nombre = '', parametro, modo] = hash.replace(/^#\/?/, '').split('/')
  if (!(PANTALLAS as readonly string[]).includes(nombre)) return RUTA_INICIAL
  if (nombre === 'leccion') {
    return parametro && tipoDeId(parametro) === 'leccion' ? { pantalla: 'leccion', leccion: parametro } : { pantalla: 'temario' }
  }
  if (nombre === 'prueba') {
    return parametro && tipoDeId(parametro) === 'pruebaNivel' ? { pantalla: 'prueba', prueba: parametro } : { pantalla: 'temario' }
  }
  if (nombre === 'obra') {
    return parametro && tipoDeId(parametro) === 'obra' ? { pantalla: 'obra', obra: parametro } : { pantalla: 'repertorio' }
  }
  if (nombre === 'juego') {
    const tipo = parametro ? tipoDeId(parametro) : null
    if (!parametro || (tipo !== 'ejercicio' && tipo !== 'obra')) return { pantalla: 'temario' }
    // Una obra no es de la prueba de nivel: su segmento `prueba` se ignora.
    if (modo === SEGMENTO_PRUEBA && tipo === 'ejercicio') return { pantalla: 'juego', ejercicio: parametro, actuacion: true, modoPrueba: true }
    return modo === SEGMENTO_ACTUACION ? { pantalla: 'juego', ejercicio: parametro, actuacion: true } : { pantalla: 'juego', ejercicio: parametro }
  }
  return { pantalla: nombre as Pantalla }
}

/** Pantalla de un hash (atajo de `rutaDeHash`). */
export function pantallaDeHash(hash: string): Pantalla {
  return rutaDeHash(hash).pantalla
}

type PantallaSinParametro = Exclude<Pantalla, 'leccion' | 'prueba' | 'juego' | 'obra'>

export function hashDe(pantalla: PantallaSinParametro): string {
  return `#/${pantalla}`
}

export function hashDeLeccion(id: string): string {
  return `#/leccion/${id}`
}

export function hashDeObra(id: string): string {
  return `#/obra/${id}`
}

export function hashDePrueba(id: string): string {
  return `#/prueba/${id}`
}

/** Vista de juego de un ejercicio o de una obra (`ejercicio` es el id de cualquiera de los dos). */
export function hashDeJuego(ejercicio: string, actuacion = false): string {
  return actuacion ? `#/juego/${ejercicio}/${SEGMENTO_ACTUACION}` : `#/juego/${ejercicio}`
}

/** Ejercicio tocado desde la prueba de nivel: siempre en actuación. */
export function hashDeJuegoPrueba(ejercicio: string): string {
  return `#/juego/${ejercicio}/${SEGMENTO_PRUEBA}`
}

/** Sección del menú que se marca como actual (una lección, la prueba y su juego pertenecen al temario). */
export function seccionDe(pantalla: Pantalla): PantallaSinParametro {
  if (pantalla === 'obra') return 'repertorio'
  return pantalla === 'leccion' || pantalla === 'prueba' || pantalla === 'juego' ? 'temario' : pantalla
}

/** Ruta actual; cambia al navegar con enlaces de hash o con atrás y adelante. */
export function useRuta(): Ruta {
  const [ruta, setRuta] = useState<Ruta>(() => (typeof window === 'undefined' ? RUTA_INICIAL : rutaDeHash(window.location.hash)))
  useEffect(() => {
    const alCambiar = () => setRuta(rutaDeHash(window.location.hash))
    window.addEventListener('hashchange', alCambiar)
    alCambiar() // por si el hash cambió entre el primer pintado y este efecto
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  return ruta
}
