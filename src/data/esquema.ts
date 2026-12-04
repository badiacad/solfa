/**
 * Tablas de Dexie (docs/domain-model.md §4 y §9).
 * `progresoLecciones` se adelantó a V1 porque el primer slice incluye el desbloqueo de lecciones (R3).
 * La versión 2 añade `pruebasNivel`, `estadisticasDia` y `puntosDebiles`; la 3, `sincronizacion`; la 4, `puntosDebilesOtros`.
 * Llegan en sus slices: importadas y generados.
 */

export const INSTRUMENTOS = ['gtr', 'baj', 'pno', 'voz'] as const
export type Instrumento = (typeof INSTRUMENTOS)[number]
/** ¿Es un instrumento conocido? */
export function esInstrumento(valor: unknown): valor is Instrumento {
  return INSTRUMENTOS.some((instrumento) => instrumento === valor)
}
export type Modo = 'practica' | 'actuacion'
export type TipoElemento = 'ejercicio' | 'obra'
export type FormatoArchivo = 'musicxml' | 'guitarpro' | 'midi' | 'lrc'
/** Cursos del itinerario de conservatorio (P2, docs/domain-model.md §2). */
export type Curso = 'ee1' | 'ee2' | 'ee3' | 'ee4' | 'ep1' | 'ep2' | 'ep3' | 'ep4' | 'ep5' | 'ep6'

// ---- Catálogo (§4.1) ----

export interface Paquete {
  id: string // gtr.g1
  instrumento: Instrumento
  grado: number
  versionContenido: string
  descargadoEn: string // ISO 8601
  tamanoBytes: number
}

export interface Leccion {
  id: string // gtr.g1.l03
  paquete: string
  instrumento: Instrumento
  grado: number
  curso?: Curso
  orden: number
  claveTitulo: string // clave i18n
  objetivoEstrellas: number // R-PROG-2
  elementos: string[] // ejercicios y obras, en orden
}

/** Prueba de nivel de un grado (R-PROG-3). */
export interface PruebaNivel {
  id: string // gtr.g1.prueba
  paquete: string
  instrumento: Instrumento
  grado: number
  curso?: Curso
  elementos: string[] // ejercicios de la prueba
  objetivoEstrellas: number
}

export interface Elemento {
  id: string // gtr.g1.e07
  paquete: string
  instrumento: Instrumento
  grado: number
  curso?: Curso
  tipo: TipoElemento
  archivoOriginal?: string // id en `archivos`
  listaNotas: string // id en `listasNotas`
  fuente?: string // registro de licencias (obras)
  licencia?: string
  leccionSugerida?: string // id de lección (obras): desde dónde se puede tocar; no bloquea nada (V4-D4)
}

/** Lista de notas esperadas (docs/domain-model.md §3). */
export interface NotaEsperada {
  i: number
  midi: number // 0–127
  inicio: number // en pulsos
  duracion: number // en pulsos
  compas: number
  cuerda?: number // guitarra y bajo
  traste?: number
  mano?: 'izquierda' | 'derecha' // piano
  acorde?: string
  silaba?: string
}

export interface CambioTempo {
  pulso: number
  ppm: number
}

export interface CambioCompas {
  pulso: number
  numerador: number
  denominador: number
}

export interface ListaNotas {
  id: string
  tempo: CambioTempo[]
  compas: CambioCompas[]
  notas: NotaEsperada[]
}

export interface Archivo {
  id: string
  huella: string // SHA-256
  formato: FormatoArchivo
  contenido: ArrayBuffer // bytes (no Blob: WebKit/Safari falla al guardar Blobs en IndexedDB; V4-D11)
}

// ---- Progreso e historial (§4.3) ----

export interface Desglose {
  notas: number
  ritmo: number
  afinacion?: number // solo voz
}

export interface Intento {
  id: string // UUID
  elemento: string
  instrumento: Instrumento
  modo: Modo
  inicio: string // ISO 8601
  duracionMs: number
  tempoPorcentaje: number
  puntuacion?: number // solo actuación
  estrellas?: number
  desglose?: Desglose
  /** Copia del retardo aplicado en ese intento (la calibración puede cambiar después); sin calibración válida, no hay (R-CAL-4). */
  calibracionMs?: number
  dispositivo: string
}

export interface ResultadoDeNota {
  i: number
  tono: string
  ritmo: string
  fraccionAfinada?: number
  compas: number
}

export interface DetalleIntento {
  intento: string
  inicio: string // para borrar a los 90 días (M9)
  notas: ResultadoDeNota[]
}

export interface ProgresoElemento {
  elemento: string
  instrumento: Instrumento
  mejorPuntuacion: number
  mejoresEstrellas: number
  superado: boolean
  superadoEn?: string
  cambiadoEn: string
}

export interface ProgresoLeccion {
  leccion: string
  instrumento: Instrumento
  superada: boolean
  superadaEn?: string
  como?: 'leccion' | 'prueba'
}

/** Minutos de práctica de un dispositivo en un día (R-STAT-1). */
export interface EstadisticaDia {
  fecha: string // AAAA-MM-DD
  dispositivo: string
  minutos: number
}

/** Tipos de fallo de los puntos débiles (R-STAT-3). */
export type TipoFallo = 'nota' | 'octava' | 'ritmo' | 'afinacion' | 'tecnica'

export interface PuntoDebil {
  id: string // instrumento.tipo.elemento
  instrumento: Instrumento
  tipo: TipoFallo
  elemento: string
  veces: number // en las últimas 5 sesiones
  ultimaVez: string // ISO 8601
}

/** Punto débil de otro dispositivo, traído por la sincronización (V3-D10, M6). */
export interface PuntoDebilOtro extends PuntoDebil {
  dispositivo: string
}

// ---- Ajustes y estado (§4.4) ----

export interface Ajuste {
  clave: string
  valor: unknown
  cambiadoEn: string
}

export interface Calibracion {
  dispositivo: string
  equipoAudio: string
  retardoMs: number
  dispersionMs: number
  fecha: string
}

export interface Dispositivo {
  id: string
}

export const CLAVE_ESTADO_SINCRONIZACION = 'estado'

/** Códigos cerrados de error de sincronización; nunca un mensaje con datos del usuario. */
export type CodigoErrorSincronizacion = 'red' | 'permiso' | 'cuota' | 'demasiadoGrande' | 'desconocido'

/** Estado de la sincronización: una sola fila (clave 'estado'). Marca de cambios pendientes, no cola (V3-D4). */
export interface EstadoSincronizacion {
  clave: typeof CLAVE_ESTADO_SINCRONIZACION
  pendiente: boolean
  ultimaSincronizacion?: string // ISO 8601
  ultimoError?: CodigoErrorSincronizacion
  cambiadoEn: string // ISO 8601
}

/** Claves e índices de cada tabla, en la sintaxis de Dexie. La primera es la clave. */
export const ESQUEMA_V1 = {
  paquetes: 'id, instrumento',
  lecciones: 'id, paquete, [instrumento+grado], curso',
  elementos: 'id, paquete, [instrumento+grado], curso, tipo',
  listasNotas: 'id',
  archivos: 'id, huella',
  intentos: 'id, elemento, inicio, [elemento+modo]',
  detalleIntentos: 'intento, inicio',
  progresoElementos: 'elemento, instrumento',
  progresoLecciones: 'leccion, instrumento',
  ajustes: 'clave',
  calibraciones: '[dispositivo+equipoAudio]',
  dispositivo: 'id',
} as const

/** Versión 2: añade las tablas de V2 sin tocar las de la versión 1. */
export const ESQUEMA_V2 = {
  ...ESQUEMA_V1,
  pruebasNivel: 'id, [instrumento+grado], curso',
  estadisticasDia: '[fecha+dispositivo], fecha',
  puntosDebiles: 'id, instrumento',
} as const

/** Versión 3: añade `sincronizacion` sin tocar las tablas anteriores. */
export const ESQUEMA_V3 = {
  ...ESQUEMA_V2,
  sincronizacion: 'clave',
} as const

/** Versión 4: añade `puntosDebilesOtros` (los de los demás dispositivos; solo los escribe la sincronización). */
export const ESQUEMA_V4 = {
  ...ESQUEMA_V3,
  puntosDebilesOtros: '[dispositivo+id], instrumento',
} as const
