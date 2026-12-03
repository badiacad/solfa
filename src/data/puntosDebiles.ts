import type { BaseSolfa } from './base.ts'
import type { Instrumento, Intento, ListaNotas, PuntoDebil, ResultadoDeNota, TipoFallo } from './esquema.ts'

/**
 * Puntos débiles (R-STAT-3, docs/business-logic.md §9): el mismo tipo de fallo en el mismo elemento que se repite
 * UMBRAL_FALLOS veces o más en las últimas SESIONES_CONSIDERADAS sesiones.
 * V2-D4: sesión = intento guardado del instrumento. V2-D5: elemento = la nota de la guitarra por su posición
 * (`c<cuerda>t<traste>`); los tipos `afinacion` y `tecnica` no se usan con guitarra.
 */

export const UMBRAL_FALLOS = 3
export const SESIONES_CONSIDERADAS = 5

export interface Fallo {
  tipo: TipoFallo
  elemento: string
}

export interface SesionConFallos {
  /** ISO 8601 */
  fecha: string
  fallos: readonly Fallo[]
}

type Recuento = Pick<PuntoDebil, 'tipo' | 'elemento' | 'veces' | 'ultimaVez'>

/**
 * Función pura: cuenta en cuántas sesiones distintas aparece cada fallo (como mucho 1 por sesión, V2-D6)
 * y devuelve los que llegan al umbral.
 */
export function puntosDebilesDe(sesiones: readonly SesionConFallos[], umbral: number = UMBRAL_FALLOS): Recuento[] {
  const cuentas = new Map<string, Recuento>()
  for (const { fecha, fallos } of sesiones) {
    const vistos = new Set<string>()
    for (const { tipo, elemento } of fallos) {
      const clave = `${tipo}.${elemento}`
      if (vistos.has(clave)) continue
      vistos.add(clave)
      const actual = cuentas.get(clave)
      if (actual) {
        actual.veces += 1
        if (fecha > actual.ultimaVez) actual.ultimaVez = fecha
      } else {
        cuentas.set(clave, { tipo, elemento, veces: 1, ultimaVez: fecha })
      }
    }
  }
  return [...cuentas.values()].filter((p) => p.veces >= umbral)
}

/** Tipos de fallo de una nota guardada; lo correcto, no tocado y no exigido no cuenta. */
function tiposDeFallo(nota: ResultadoDeNota, contarRitmo: boolean): TipoFallo[] {
  const tipos: TipoFallo[] = []
  if (nota.tono === 'equivocada') tipos.push('nota')
  else if (nota.tono === 'octava') tipos.push('octava')
  if (contarRitmo && (nota.ritmo === 'adelantada' || nota.ritmo === 'atrasada')) tipos.push('ritmo')
  return tipos
}

/** El ritmo puntúa solo en actuación con calibración válida (R-CAL-4). */
function ritmoPuntua(intento: Intento): boolean {
  return intento.modo === 'actuacion' && typeof intento.calibracionMs === 'number'
}

function elementoDeNota(lista: ListaNotas | undefined, i: number): string | undefined {
  const nota = lista?.notas.find((n) => n.i === i)
  return nota?.cuerda === undefined || nota.traste === undefined ? undefined : `c${nota.cuerda}t${nota.traste}`
}

/**
 * Recalcula los puntos débiles del instrumento a partir de sus últimas sesiones y reemplaza los guardados.
 * Pensada para llamarse dentro de la transacción de `guardarIntento`.
 */
export async function actualizarPuntosDebiles(base: BaseSolfa, instrumento: Instrumento): Promise<void> {
  const intentos = await base.intentos
    .orderBy('inicio')
    .reverse()
    .filter((intento) => intento.instrumento === instrumento)
    .limit(SESIONES_CONSIDERADAS)
    .toArray()
  const detalles = await base.detalleIntentos.bulkGet(intentos.map((intento) => intento.id))
  const idsElementos = [...new Set(intentos.map((intento) => intento.elemento))]
  const elementos = await base.elementos.bulkGet(idsElementos)
  const idsListas = [...new Set(elementos.flatMap((elemento) => (elemento ? [elemento.listaNotas] : [])))]
  const listas = new Map((await base.listasNotas.bulkGet(idsListas)).flatMap((lista) => (lista ? [[lista.id, lista] as const] : [])))
  const listaDe = new Map(idsElementos.map((id, k) => [id, listas.get(elementos[k]?.listaNotas ?? '')]))

  const sesiones: SesionConFallos[] = intentos.map((intento, k) => {
    const lista = listaDe.get(intento.elemento)
    const puntua = ritmoPuntua(intento)
    const fallos = (detalles[k]?.notas ?? []).flatMap((nota) => {
      const elemento = elementoDeNota(lista, nota.i)
      return elemento === undefined ? [] : tiposDeFallo(nota, puntua).map((tipo) => ({ tipo, elemento }))
    })
    return { fecha: intento.inicio, fallos }
  })

  const puntos: PuntoDebil[] = puntosDebilesDe(sesiones).map((p) => ({
    id: `${instrumento}.${p.tipo}.${p.elemento}`,
    instrumento,
    ...p,
  }))
  await base.puntosDebiles.where('instrumento').equals(instrumento).delete()
  await base.puntosDebiles.bulkPut(puntos)
}
