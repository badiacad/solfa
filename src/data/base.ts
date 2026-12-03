import { Dexie, type EntityTable } from 'dexie'
import {
  ESQUEMA_V1,
  ESQUEMA_V2,
  type Ajuste,
  type Archivo,
  type Calibracion,
  type DetalleIntento,
  type Dispositivo,
  type Elemento,
  type EstadisticaDia,
  type Intento,
  type Leccion,
  type ListaNotas,
  type Paquete,
  type ProgresoElemento,
  type ProgresoLeccion,
  type PruebaNivel,
  type PuntoDebil,
} from './esquema.ts'

export const NOMBRE_BASE = 'solfa'
export const VERSION_ESQUEMA = 2

/** Base local de Solfa (IndexedDB con Dexie, S7). */
export type BaseSolfa = Dexie & {
  paquetes: EntityTable<Paquete, 'id'>
  lecciones: EntityTable<Leccion, 'id'>
  elementos: EntityTable<Elemento, 'id'>
  listasNotas: EntityTable<ListaNotas, 'id'>
  archivos: EntityTable<Archivo, 'id'>
  intentos: EntityTable<Intento, 'id'>
  detalleIntentos: EntityTable<DetalleIntento, 'intento'>
  progresoElementos: EntityTable<ProgresoElemento, 'elemento'>
  progresoLecciones: EntityTable<ProgresoLeccion, 'leccion'>
  ajustes: EntityTable<Ajuste, 'clave'>
  // Clave compuesta [dispositivo+equipoAudio]: EntityTable solo admite una propiedad como clave.
  calibraciones: Dexie.Table<Calibracion, [string, string]>
  dispositivo: EntityTable<Dispositivo, 'id'>
  pruebasNivel: EntityTable<PruebaNivel, 'id'>
  // Clave compuesta [fecha+dispositivo], igual que calibraciones.
  estadisticasDia: Dexie.Table<EstadisticaDia, [string, string]>
  puntosDebiles: EntityTable<PuntoDebil, 'id'>
}

/**
 * Crea la base. El nombre se puede cambiar en los tests para que cada uno tenga la suya;
 * la app usa siempre NOMBRE_BASE.
 */
export function crearBase(nombre: string = NOMBRE_BASE): BaseSolfa {
  const base = new Dexie(nombre) as BaseSolfa
  base.version(1).stores(ESQUEMA_V1)
  base.version(VERSION_ESQUEMA).stores(ESQUEMA_V2)
  return base
}
