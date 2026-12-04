/**
 * Identificadores legibles y estables del catálogo (M1, docs/domain-model.md §2).
 * Nunca cambian, aunque el contenido se corrija o se reordene.
 * Los cursos de conservatorio (ee1…ep6) son etiquetas de los elementos, no identificadores del catálogo.
 */

const INSTRUMENTO = '(gtr|baj|pno|voz)'
const PAQUETE = `${INSTRUMENTO}\\.g[1-8]`
const NUMERO = '\\d{2}'
/** Nombre de obra en minúsculas, sin acentos ni espacios (`greensleeves`, `oda-alegria`). */
const NOMBRE_OBRA = '[a-z0-9-]+'
/** Ningún identificador del catálogo es más largo; evita trabajar con cadenas enormes. */
const LONGITUD_MAXIMA = 64

const FORMAS = {
  paquete: new RegExp(`^${PAQUETE}$`),
  leccion: new RegExp(`^${PAQUETE}\\.l${NUMERO}$`),
  ejercicio: new RegExp(`^${PAQUETE}\\.e${NUMERO}$`),
  obra: new RegExp(`^obra\\.${NOMBRE_OBRA}\\.${INSTRUMENTO}$`),
  pruebaNivel: new RegExp(`^${PAQUETE}\\.prueba$`),
} as const

export type TipoId = keyof typeof FORMAS

/** Elemento de un punto débil: `c<cuerda>t<traste>` (cuerda 1-99, traste 0-99). Una sola fuente para validar y mostrar. */
export const FORMATO_ELEMENTO_PUNTO_DEBIL = /^c([1-9]\d?)t(0|[1-9]\d?)$/

/** Devuelve qué tipo de identificador es, o `null` si no sigue ninguna forma de la tabla. */
export function tipoDeId(id: string): TipoId | null {
  if (id.length > LONGITUD_MAXIMA) return null
  const tipo = (Object.keys(FORMAS) as TipoId[]).find((clave) => FORMAS[clave].test(id))
  return tipo ?? null
}

/** Paquete al que pertenece una lección, ejercicio o prueba (`gtr.g1.l03` → `gtr.g1`). */
export function paqueteDe(id: string): string | null {
  const tipo = tipoDeId(id)
  if (tipo === null || tipo === 'obra' || tipo === 'paquete') return null
  const [instrumento, grado] = id.split('.')
  return `${instrumento}.${grado}`
}

/**
 * Instrumento al que pertenece un id: el primer segmento en paquetes, lecciones, ejercicios y pruebas,
 * y el último en las obras (`obra.greensleeves.gtr` → `gtr`). `null` si el id no es del catálogo.
 */
export function instrumentoDeId(id: string): string | null {
  const tipo = tipoDeId(id)
  if (tipo === null) return null
  const segmentos = id.split('.')
  return (tipo === 'obra' ? segmentos.at(-1) : segmentos[0]) ?? null
}

/** Nombre de una obra dentro de su id (`obra.greensleeves.gtr` → `greensleeves`), clave de sus textos. `null` si el id no es de una obra. */
export function nombreDeObra(id: string): string | null {
  return tipoDeId(id) === 'obra' ? (id.split('.')[1] ?? null) : null
}

/**
 * Comprueba un conjunto de identificadores del catálogo (M1):
 * sin repetidos, todos con forma válida, ninguno retirado sin aviso y ningún retirado que siga presente.
 * Devuelve la lista de problemas; vacía si todo está bien.
 */
export function revisarIds(actuales: string[], anteriores: string[] = [], retirados: string[] = []): string[] {
  const problemas: string[] = []
  const vistos = new Set<string>()
  for (const id of actuales) {
    if (vistos.has(id)) problemas.push(`Repetido: ${id}`)
    vistos.add(id)
    if (tipoDeId(id) === null) problemas.push(`Forma no válida: ${id}`)
  }
  const avisados = new Set(retirados)
  for (const id of anteriores) {
    if (!vistos.has(id) && !avisados.has(id)) problemas.push(`Desaparece sin estar en retirados: ${id}`)
  }
  for (const id of avisados) {
    if (vistos.has(id)) problemas.push(`Retirado pero sigue en el catálogo: ${id}`)
  }
  return problemas
}
