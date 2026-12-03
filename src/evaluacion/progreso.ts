import { enteroEnRango } from '../comun/numeros.ts'
import { ESTRELLAS_MAXIMAS } from './reglas.ts'

/** Estado de una lección en el temario (pantalla P5). */
export type EstadoLeccion = 'superada' | 'abierta' | 'bloqueada'

/** Estrellas guardadas: un valor que no sea un entero de 0 a 3 cuenta como 0. */
function estrellasValidas(estrellas: number | undefined): number {
  return Number.isInteger(estrellas) && estrellas !== undefined && estrellas >= 0 && estrellas <= ESTRELLAS_MAXIMAS
    ? estrellas
    : 0
}

/** El objetivo en estrellas de una lección o prueba es un entero de 1 a 3. */
export function objetivoValido(objetivo: number): boolean {
  return enteroEnRango(objetivo, 1, ESTRELLAS_MAXIMAS)
}

/**
 * R-PROG-1 y R-PROG-2: una lección se supera al conseguir su objetivo en estrellas, en modo actuación,
 * en todos sus ejercicios (maqueta P6: "Objetivo: ★★ en los tres"). Quien llama pasa solo estrellas de actuación;
 * un ejercicio sin intento cuenta como 0. El objetivo es de 1 a 3: otro valor es un error del contenido.
 */
export function leccionSuperada(objetivoEstrellas: number, mejoresEstrellas: readonly (number | undefined)[]): boolean {
  if (!objetivoValido(objetivoEstrellas)) {
    throw new RangeError(`Objetivo de lección no válido: ${objetivoEstrellas}`)
  }
  return mejoresEstrellas.length > 0 && mejoresEstrellas.every((estrellas) => estrellasValidas(estrellas) >= objetivoEstrellas)
}

/**
 * R-PROG-1: las lecciones se abren en orden. Las superadas siguen superadas (también por prueba de nivel, V2);
 * la primera sin superar está abierta y las siguientes, bloqueadas. Un id repetido se ignora.
 */
export function estadosLecciones(idsEnOrden: readonly string[], superadas: ReadonlySet<string>): Map<string, EstadoLeccion> {
  const estados = new Map<string, EstadoLeccion>()
  let hayAbierta = false
  for (const id of idsEnOrden) {
    if (estados.has(id)) continue
    if (superadas.has(id)) {
      estados.set(id, 'superada')
    } else {
      estados.set(id, hayAbierta ? 'bloqueada' : 'abierta')
      hayAbierta = true
    }
  }
  return estados
}
