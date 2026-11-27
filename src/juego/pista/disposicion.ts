import type { CambioCompas, NotaEsperada } from '../../data/esquema.ts'
import type { CategoriaResultado } from '../categoria.ts'

/**
 * Disposición de la pista de la vista de juego (ui.md §4, maqueta `Juego-Practica`): dónde va cada cuerda, cada
 * nota y cada línea de compás en un instante. Es geometría pura; el dibujo (PixiJS) solo la pinta.
 * Las notas avanzan de derecha a izquierda hacia la línea de toque.
 */

/** La línea de toque, a esta fracción del ancho desde la izquierda (en la maqueta, a la izquierda de la pista). */
export const LINEA_TOQUE = 0.22
/** Pulsos que caben entre la línea de toque y el borde derecho. */
export const PULSOS_VISIBLES = 6
/** Margen arriba y abajo de las cuerdas, en fracción del alto. */
export const MARGEN_VERTICAL = 0.14
/** Radio de una nota respecto a la separación entre cuerdas; la esperada, algo mayor. */
export const RADIO_NOTA = 0.36
export const RADIO_ESPERADA = 0.46
/** Radio máximo de una nota (px): en pantallas altas las cuerdas se separan, pero las notas no crecen sin fin (maqueta PC: unos 40 px de diámetro). */
export const RADIO_MAXIMO_PX = 22
export const RADIO_MAXIMO_ESPERADA_PX = (RADIO_MAXIMO_PX * RADIO_ESPERADA) / RADIO_NOTA
/** Grosor de la cuerda más fina y lo que crece cada cuerda hacia la más grave (ui.md: grosor creciente). */
export const GROSOR_CUERDA = 1
export const GROSOR_POR_CUERDA = 0.5

const PULSOS_POR_REDONDA = 4

export type EstadoNotaPista = 'pasada' | 'esperada' | 'futura'

export interface NotaEnPista {
  i: number
  x: number
  y: number
  radio: number
  traste: number
  estado: EstadoNotaPista
  /** Resultado ya decidido (modo actuación): se pinta con su color e icono (ui.md §4.1). */
  categoria?: CategoriaResultado
}

export interface CuerdaEnPista {
  cuerda: number
  y: number
  grosor: number
}

export interface CompasEnPista {
  numero: number
  x: number
}

export interface Disposicion {
  lineaToqueX: number
  cuerdas: CuerdaEnPista[]
  notas: NotaEnPista[]
  compases: CompasEnPista[]
}

export interface DatosPista {
  ancho: number
  alto: number
  numeroCuerdas: number
  /** Posición de la pista en pulsos (la del motor). */
  posicion: number
  notas: readonly NotaEsperada[]
  /** Índice `i` de la nota esperada (`null` si ya no hay, o en actuación, donde no se espera a ninguna). */
  esperada: number | null
  /** Modo actuación: resultado de cada nota ya decidida, por su índice `i`. Las que no están, pendientes. */
  categorias?: ReadonlyMap<number, CategoriaResultado>
  compas: CambioCompas
  /** Pulso en que acaba la pista (hasta ahí se dibujan compases). */
  finPulsos: number
}

type NotaConPosicion = NotaEsperada & { cuerda: number; traste: number }

function tienePosicion(nota: NotaEsperada): nota is NotaConPosicion {
  return nota.cuerda !== undefined && nota.traste !== undefined
}

function estadoDe(i: number, indiceEsperada: number): EstadoNotaPista {
  if (i < indiceEsperada) return 'pasada'
  return i === indiceEsperada ? 'esperada' : 'futura'
}

export function pulsosPorCompas({ numerador, denominador }: CambioCompas): number {
  return (numerador * PULSOS_POR_REDONDA) / denominador
}

/** Calcula la disposición; lo que queda fuera de la vista (con un margen de una nota) no se incluye. */
export function disponerPista(datos: DatosPista): Disposicion {
  const { ancho, alto, numeroCuerdas, posicion, esperada } = datos
  const lineaToqueX = ancho * LINEA_TOQUE
  // Medidas no válidas (lienzo aún sin tamaño, datos rotos): nada que dibujar, y ningún bucle sin fin.
  const validos = [ancho, alto, posicion, datos.finPulsos].every(Number.isFinite) && ancho > 0 && alto > 0 && Number.isInteger(numeroCuerdas) && numeroCuerdas > 0
  if (!validos) return { lineaToqueX: 0, cuerdas: [], notas: [], compases: [] }
  const pxPorPulso = (ancho - lineaToqueX) / PULSOS_VISIBLES
  const arriba = alto * MARGEN_VERTICAL
  // Con una sola cuerda no hay separación entre cuerdas: se usa la mitad del alto útil para el tamaño de las notas.
  const separacion = numeroCuerdas > 1 ? (alto - 2 * arriba) / (numeroCuerdas - 1) : (alto - 2 * arriba) / 2
  const xDe = (pulso: number) => lineaToqueX + (pulso - posicion) * pxPorPulso
  const yDe = (cuerda: number) => arriba + (cuerda - 1) * separacion
  /** Margen horizontal: una nota a medio salir de la vista aún se dibuja. */
  const margenVisible = separacion * RADIO_ESPERADA
  const visible = (x: number) => x >= -margenVisible && x <= ancho + margenVisible

  const cuerdas = Array.from({ length: numeroCuerdas }, (_, i) => ({
    cuerda: i + 1,
    y: yDe(i + 1),
    grosor: GROSOR_CUERDA + i * GROSOR_POR_CUERDA,
  }))

  // Sin nota esperada (terminado), todas son pasadas: se compara con un índice infinito.
  const indiceEsperada = esperada === null ? Number.POSITIVE_INFINITY : esperada
  const notas = datos.notas
    .filter(tienePosicion)
    .filter((nota) => nota.cuerda >= 1 && nota.cuerda <= numeroCuerdas && visible(xDe(nota.inicio)))
    .map((nota): NotaEnPista => {
      const categoria = datos.categorias?.get(nota.i)
      // En actuación no hay nota esperada: cada una está decidida (pasada) o pendiente (futura).
      const estado: EstadoNotaPista = datos.categorias ? (categoria ? 'pasada' : 'futura') : estadoDe(nota.i, indiceEsperada)
      return {
        i: nota.i,
        x: xDe(nota.inicio),
        y: yDe(nota.cuerda),
        radio: Math.min(separacion * (estado === 'esperada' ? RADIO_ESPERADA : RADIO_NOTA), estado === 'esperada' ? RADIO_MAXIMO_ESPERADA_PX : RADIO_MAXIMO_PX),
        traste: nota.traste,
        estado,
        ...(categoria ? { categoria } : {}),
      }
    })

  // Solo los compases de la vista: se empieza en el primero que puede verse, no en el pulso 0 de la pista.
  // La cifra de compás es la primera de la lista (los ejercicios del grado 1 no la cambian).
  const largoCompas = pulsosPorCompas(datos.compas)
  const compases: CompasEnPista[] = []
  const primerPulsoVisible = posicion - (lineaToqueX + margenVisible) / pxPorPulso
  const primero = largoCompas > 0 ? Math.max(0, Math.floor((primerPulsoVisible - datos.compas.pulso) / largoCompas)) : 0
  for (let n = primero, pulso = datos.compas.pulso + n * largoCompas; largoCompas > 0 && pulso <= datos.finPulsos; n += 1, pulso += largoCompas) {
    const x = xDe(pulso)
    if (x > ancho + margenVisible) break
    if (visible(x)) compases.push({ numero: n + 1, x })
  }

  return { lineaToqueX, cuerdas, notas, compases }
}
