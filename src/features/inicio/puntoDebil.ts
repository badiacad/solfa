import { FORMATO_ELEMENTO_PUNTO_DEBIL } from '../../contenido/ids.ts'
import type { PuntoDebil } from '../../data/esquema.ts'

/** Tipos de fallo que se muestran en Inicio (V2-D5: `afinacion` y `tecnica` no se usan con guitarra). */
const TIPOS_MOSTRADOS = ['nota', 'octava', 'ritmo'] as const
export type TipoPuntoDebil = (typeof TIPOS_MOSTRADOS)[number]

function esTipoMostrado(tipo: string): tipo is TipoPuntoDebil {
  return (TIPOS_MOSTRADOS as readonly string[]).includes(tipo)
}

export interface PuntoDebilPrincipal {
  /** Altura de la nota (MIDI), con la afinación del instrumento. */
  nota: number
  cuerda: number
  tipo: TipoPuntoDebil
}

/** `c<cuerda>t<traste>` → MIDI y cuerda; `undefined` si el formato o la cuerda no valen. */
function posicionDe(elemento: string, afinacion: readonly number[]): { nota: number; cuerda: number } | undefined {
  const partes = FORMATO_ELEMENTO_PUNTO_DEBIL.exec(elemento)
  if (!partes) return undefined
  const cuerda = Number(partes[1])
  const traste = Number(partes[2])
  const alAire = afinacion[cuerda - 1]
  if (alAire === undefined) return undefined
  const nota = alAire + traste
  return Number.isSafeInteger(nota) ? { nota, cuerda } : undefined
}

/**
 * Función pura: el punto débil principal es el de más `veces`; a igualdad, el de `ultimaVez` más reciente.
 * Ignora los tipos que no se muestran y los elementos con formato inválido.
 */
export function puntoDebilPrincipal(
  puntos: readonly Pick<PuntoDebil, 'tipo' | 'elemento' | 'veces' | 'ultimaVez'>[],
  afinacion: readonly number[],
): PuntoDebilPrincipal | undefined {
  let mejor: { punto: (typeof puntos)[number]; tipo: TipoPuntoDebil; posicion: { nota: number; cuerda: number } } | undefined
  for (const punto of puntos) {
    if (!esTipoMostrado(punto.tipo)) continue
    const posicion = posicionDe(punto.elemento, afinacion)
    if (!posicion) continue
    const gana =
      !mejor || punto.veces > mejor.punto.veces || (punto.veces === mejor.punto.veces && punto.ultimaVez > mejor.punto.ultimaVez)
    if (gana) mejor = { punto, tipo: punto.tipo, posicion }
  }
  if (!mejor) return undefined
  return { ...mejor.posicion, tipo: mejor.tipo }
}
