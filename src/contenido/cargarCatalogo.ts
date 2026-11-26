import { EJERCICIOS, LECCIONES, PAQUETE, VERSION_CONTENIDO } from '../../content/gtr/g1/paquete.ts'
import type { BaseSolfa } from '../data/base.ts'
import type { Elemento, ListaNotas } from '../data/esquema.ts'
import { generarListaNotas } from './generar.ts'

const INSTRUMENTO = 'gtr'
const GRADO = 1

/**
 * Carga en la base local el paquete del grado 1 de guitarra, que viene dentro de la app (M2).
 * Solo escribe si la versión guardada es distinta, en una transacción (todo o nada). Devuelve si ha escrito.
 */
export async function cargarCatalogoIncluido(base: BaseSolfa, ahora: Date = new Date()): Promise<boolean> {
  const guardado = await base.paquetes.get(PAQUETE)
  if (guardado?.versionContenido === VERSION_CONTENIDO) return false

  const listas: ListaNotas[] = EJERCICIOS.map((ejercicio) => generarListaNotas(ejercicio, INSTRUMENTO))
  const elementos: Elemento[] = EJERCICIOS.map((ejercicio) => ({
    id: ejercicio.id,
    paquete: PAQUETE,
    instrumento: INSTRUMENTO,
    grado: GRADO,
    tipo: 'ejercicio',
    listaNotas: ejercicio.id,
  }))

  await base.transaction('rw', [base.paquetes, base.lecciones, base.elementos, base.listasNotas], async () => {
    await base.lecciones.bulkPut([...LECCIONES])
    await base.elementos.bulkPut(elementos)
    await base.listasNotas.bulkPut(listas)
    await base.paquetes.put({
      id: PAQUETE,
      instrumento: INSTRUMENTO,
      grado: GRADO,
      versionContenido: VERSION_CONTENIDO,
      descargadoEn: ahora.toISOString(),
      tamanoBytes: 0, // incluido en la app: no se descarga
    })
  })
  return true
}
