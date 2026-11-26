import type { Instrumento } from '../data/esquema.ts'

/**
 * Instrumento y grado que existen en el primer slice (R1, R3). Cuando lleguen más instrumentos y grados,
 * saldrán de los ajustes y del progreso; mientras, este es el único sitio donde se fijan.
 */
export const INSTRUMENTO_ACTUAL: Instrumento = 'gtr'
export const GRADO_ACTUAL = 1
