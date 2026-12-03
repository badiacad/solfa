import { PRUEBA } from '../../content/gtr/g1/paquete.ts'
import type { Ajustes } from '../data/ajustes.ts'
import type { Instrumento } from '../data/esquema.ts'

type Itinerario = NonNullable<Ajustes['itinerario']>

/**
 * Instrumento y grado que existen en el primer slice (R1, R3). Cuando lleguen más instrumentos y grados,
 * saldrán de los ajustes y del progreso; mientras, este es el único sitio donde se fijan.
 */
export const INSTRUMENTO_ACTUAL: Instrumento = 'gtr'
export const GRADO_ACTUAL = 1
export const ITINERARIO_ACTUAL: Itinerario = 'graduados'

/** Lo que se puede elegir en el primer uso y en Ajustes: guitarra y exámenes graduados (R1; el resto, en su fase). */
export const INSTRUMENTOS_DISPONIBLES: readonly Instrumento[] = [INSTRUMENTO_ACTUAL]
export const ITINERARIOS_DISPONIBLES: readonly Itinerario[] = [ITINERARIO_ACTUAL]

/** Id de la prueba de nivel del grado en curso (R-PROG-3). */
export const ID_PRUEBA_ACTUAL = PRUEBA.id
