import type { BaseSolfa } from './base.ts'
import { esInstrumento, INSTRUMENTOS } from './esquema.ts'
import { marcarPendiente } from './pendiente.ts'

/**
 * Ajustes del usuario (docs/domain-model.md §4.4). Cada valor se valida al leerlo: lo guardado en el navegador
 * puede estar corrupto o venir de una versión anterior, y entonces se usa el valor por defecto.
 * `instrumento` y `tema` los piden las pantallas P1 y P14; se añadirán a domain-model.md en su revisión.
 */
export const IDIOMAS_AJUSTE = ['es', 'ca', 'en'] as const
export const INSTRUMENTOS_AJUSTE = INSTRUMENTOS
export { esInstrumento }
export const ITINERARIOS = ['graduados', 'conservatorio'] as const
export const OBJETIVOS_DIARIOS_MIN = [5, 10, 15, 30] as const
export const TEMAS = ['auto', 'claro', 'oscuro'] as const
/** Volumen del acompañamiento al escuchar una obra (V4.8b1): de 0 a 100, en pasos de `PASO_VOLUMEN`. */
export const PASO_VOLUMEN = 10
export const VOLUMENES_ACOMPANAMIENTO = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const
const BOOLEANOS = [true, false] as const

export interface Ajustes {
  idioma: (typeof IDIOMAS_AJUSTE)[number] | undefined
  instrumento: (typeof INSTRUMENTOS_AJUSTE)[number] | undefined
  itinerario: (typeof ITINERARIOS)[number] | undefined
  objetivoDiario: (typeof OBJETIVOS_DIARIOS_MIN)[number]
  tema: (typeof TEMAS)[number]
  volumenAcompanamiento: (typeof VOLUMENES_ACOMPANAMIENTO)[number]
  /** «Que suene mi parte» (pista 1) al escuchar una obra; apagado por defecto. */
  sueneMiParte: boolean
}

export type ClaveAjuste = keyof Ajustes

/** Objetivo diario recomendado (maqueta P1, "15 min · recomendado"). */
export const OBJETIVO_DIARIO_RECOMENDADO = 15

/** Volumen inicial del acompañamiento (maquetas `Partitura-Movil` y `Partitura-PC`, «70 %»). */
export const VOLUMEN_ACOMPANAMIENTO_INICIAL = 70

const POR_DEFECTO: Ajustes = {
  idioma: undefined,
  instrumento: undefined,
  itinerario: undefined,
  objetivoDiario: OBJETIVO_DIARIO_RECOMENDADO,
  tema: 'auto',
  volumenAcompanamiento: VOLUMEN_ACOMPANAMIENTO_INICIAL,
  sueneMiParte: false,
}

const VALIDOS: Record<ClaveAjuste, readonly unknown[]> = {
  idioma: IDIOMAS_AJUSTE,
  instrumento: INSTRUMENTOS_AJUSTE,
  itinerario: ITINERARIOS,
  objetivoDiario: OBJETIVOS_DIARIOS_MIN,
  tema: TEMAS,
  volumenAcompanamiento: VOLUMENES_ACOMPANAMIENTO,
  sueneMiParte: BOOLEANOS,
}

const CLAVES = Object.keys(POR_DEFECTO) as ClaveAjuste[]

export function esValido(clave: string, valor: unknown): boolean {
  return Object.hasOwn(VALIDOS, clave) && VALIDOS[clave as ClaveAjuste].includes(valor)
}

/** Lee todos los ajustes; un valor que falte o no sea válido se sustituye por el de por defecto. */
export async function leerAjustes(base: BaseSolfa): Promise<Ajustes> {
  const guardados = await base.ajustes.bulkGet(CLAVES)
  const ajustes: Ajustes = { ...POR_DEFECTO }
  guardados.forEach((ajuste, posicion) => {
    const clave = CLAVES[posicion]
    if (clave && ajuste && esValido(clave, ajuste.valor)) Object.assign(ajustes, { [clave]: ajuste.valor })
  })
  return ajustes
}

/**
 * Guarda varios ajustes a la vez con su fecha de cambio (para la fusión de M6). Si uno no es válido, no guarda nada.
 * Solo escribe (y marca `pendiente`) las claves cuyo valor difiere de lo guardado, comparado dentro de la transacción.
 * Devuelve si hubo cambios.
 */
export async function guardarAjustes(base: BaseSolfa, cambios: Partial<Ajustes>, ahora: Date = new Date()): Promise<boolean> {
  const definidos = Object.entries(cambios).filter(([, valor]) => valor !== undefined)
  const noValido = definidos.find(([clave, valor]) => !esValido(clave, valor))
  if (noValido) throw new RangeError(`Ajuste no válido: ${noValido[0]}`)
  // Sin cambios no hay nada que guardar ni que sincronizar.
  if (definidos.length === 0) return false
  const cambiadoEn = ahora.toISOString()
  return base.transaction('rw', [base.ajustes, base.sincronizacion], async () => {
    const guardados = await base.ajustes.bulkGet(definidos.map(([clave]) => clave))
    const distintos = definidos.filter(([, valor], posicion) => guardados[posicion]?.valor !== valor)
    if (distintos.length === 0) return false
    await base.ajustes.bulkPut(distintos.map(([clave, valor]) => ({ clave, valor, cambiadoEn })))
    await marcarPendiente(base, ahora)
    return true
  })
}

/** Valores por defecto, por si la base no se puede leer (modo privado, almacenamiento lleno). */
export function ajustesPorDefecto(): Ajustes {
  return { ...POR_DEFECTO }
}

/** El primer uso (U10) está hecho cuando hay idioma, instrumento e itinerario elegidos. */
export function primerUsoHecho(ajustes: Ajustes): boolean {
  return ajustes.idioma !== undefined && ajustes.instrumento !== undefined && ajustes.itinerario !== undefined
}
