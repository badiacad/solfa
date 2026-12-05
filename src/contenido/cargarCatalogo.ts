import { EJERCICIOS, LECCIONES, OBRAS, PAQUETE, PRUEBA, VERSION_CONTENIDO } from '../../content/gtr/g1/paquete.ts'
import { huellaSha256 } from '../comun/huella.ts'
import type { BaseSolfa } from '../data/base.ts'
import type { Archivo, Elemento, ListaNotas } from '../data/esquema.ts'
import { GRADO_ACTUAL as GRADO, INSTRUMENTO_ACTUAL as INSTRUMENTO } from './catalogoActual.ts'
import { type EjercicioFuente, generarListaNotas } from './generar.ts'
import { type ObraPaquete, type ObraPreparada, prepararObras } from './obras.ts'

/** Versión efectiva del paquete: la constante y la huella de las obras, para recargar aunque no se suba la constante. */
export async function versionEfectiva(obras: readonly ObraPaquete[]): Promise<string> {
  const contenido = obras.map(({ nombre, leccionSugerida, fuente, licencia, musicxml, notasJson }) => [
    nombre,
    leccionSugerida,
    fuente,
    licencia,
    musicxml,
    notasJson,
  ])
  return `${VERSION_CONTENIDO}+${await huellaSha256(JSON.stringify(contenido))}`
}

function archivoDeObra({ id, obra }: ObraPreparada, huella: string): Archivo {
  return { id, huella, formato: 'musicxml', contenido: new TextEncoder().encode(obra.musicxml).buffer }
}

function listasDelPaquete(ejercicios: readonly EjercicioFuente[], obras: readonly ObraPreparada[]): ListaNotas[] {
  return [...ejercicios.map((ejercicio) => generarListaNotas(ejercicio, INSTRUMENTO)), ...obras.map(({ lista }) => lista)]
}

function elementosDelPaquete(ejercicios: readonly EjercicioFuente[], obras: readonly ObraPreparada[]): Elemento[] {
  const base = { paquete: PAQUETE, instrumento: INSTRUMENTO, grado: GRADO }
  return [
    ...ejercicios.map((ejercicio): Elemento => ({ ...base, id: ejercicio.id, tipo: 'ejercicio', listaNotas: ejercicio.id })),
    ...obras.map(
      ({ id, obra }): Elemento => ({
        ...base,
        id,
        tipo: 'obra',
        archivoOriginal: id,
        listaNotas: id,
        fuente: obra.fuente,
        licencia: obra.licencia,
        leccionSugerida: obra.leccionSugerida,
      }),
    ),
  ]
}

const TABLAS_DEL_PAQUETE = (base: BaseSolfa) => [base.paquetes, base.lecciones, base.pruebasNivel, base.elementos, base.listasNotas, base.archivos]

/** Primera fase: lecciones, prueba y ejercicios. Borra lo anterior que no es obra (las obras son de la segunda fase) y no marca la versión. */
async function cargarLeccionesYEjercicios(base: BaseSolfa): Promise<void> {
  await base.transaction('rw', TABLAS_DEL_PAQUETE(base), async () => {
    const anteriores = (await base.elementos.where('paquete').equals(PAQUETE).toArray()).filter((elemento) => elemento.tipo === 'ejercicio')
    await base.listasNotas.bulkDelete(anteriores.map((elemento) => elemento.id))
    await base.elementos.bulkDelete(anteriores.map((elemento) => elemento.id))
    await base.lecciones.where('paquete').equals(PAQUETE).delete()
    await base.pruebasNivel.filter((prueba) => prueba.paquete === PAQUETE).delete()
    await base.lecciones.bulkPut([...LECCIONES])
    await base.pruebasNivel.put({ ...PRUEBA, elementos: [...PRUEBA.elementos] })
    await base.elementos.bulkPut(elementosDelPaquete(EJERCICIOS, []))
    await base.listasNotas.bulkPut(listasDelPaquete(EJERCICIOS, []))
  })
}

interface ObrasListas {
  obras: ObraPreparada[]
  archivos: Archivo[]
}

/** Comprueba las obras y construye sus archivos, sin tocar la base. */
async function prepararObrasParaGuardar(obrasPaquete: readonly ObraPaquete[]): Promise<ObrasListas> {
  const obras = prepararObras(obrasPaquete, LECCIONES, INSTRUMENTO)
  const archivos = await Promise.all(obras.map(async (obra) => archivoDeObra(obra, await huellaSha256(obra.obra.musicxml))))
  return { obras, archivos }
}

/** Segunda fase: sustituye las obras del paquete (borra las que ya no están, sin tocar el progreso) y, solo si todo va bien, marca la versión. */
async function cargarObras(base: BaseSolfa, { obras, archivos }: ObrasListas, version: string, ahora: Date): Promise<void> {
  await base.transaction('rw', TABLAS_DEL_PAQUETE(base), async () => {
    const nuevas = new Set(obras.map(({ id }) => id))
    const retiradas = (await base.elementos.where('paquete').equals(PAQUETE).toArray()).filter((elemento) => elemento.tipo === 'obra' && !nuevas.has(elemento.id))
    await base.listasNotas.bulkDelete(retiradas.map((elemento) => elemento.id))
    await base.archivos.bulkDelete(retiradas.flatMap((elemento) => (elemento.archivoOriginal ? [elemento.archivoOriginal] : [])))
    await base.elementos.bulkDelete(retiradas.map((elemento) => elemento.id))
    await base.elementos.bulkPut(elementosDelPaquete([], obras))
    await base.listasNotas.bulkPut(listasDelPaquete([], obras))
    await base.archivos.bulkPut(archivos)
    await base.paquetes.put({
      id: PAQUETE,
      instrumento: INSTRUMENTO,
      grado: GRADO,
      versionContenido: version,
      descargadoEn: ahora.toISOString(),
      tamanoBytes: 0, // incluido en la app: no se descarga
    })
  })
}

/**
 * Carga en la base local el paquete del grado 1 de guitarra, que viene dentro de la app (M2).
 * Solo escribe si la versión efectiva (constante + huella de las obras) es distinta de la guardada.
 * Primero comprueba las obras sin escribir nada; después, en dos transacciones para aislar fallos: lecciones, prueba y ejercicios
 * (borrando antes los ejercicios anteriores) y, al final, las obras (V4.4: MusicXML como bytes en `Archivo`, lista de notas y elemento) con la marca de versión.
 * Si las obras son inválidas o fallan al guardar, las obras ya instaladas siguen, las lecciones quedan cargadas, la versión no se marca
 * (se reintenta en el siguiente arranque) y el error se propaga. El progreso no se toca. Devuelve si ha escrito.
 */
export async function cargarCatalogoIncluido(
  base: BaseSolfa,
  ahora: Date = new Date(),
  obrasPaquete: readonly ObraPaquete[] = OBRAS,
): Promise<boolean> {
  const version = await versionEfectiva(obrasPaquete)
  if ((await base.paquetes.get(PAQUETE))?.versionContenido === version) return false
  const [preparacion] = await Promise.allSettled([prepararObrasParaGuardar(obrasPaquete)])
  await cargarLeccionesYEjercicios(base)
  if (preparacion.status === 'rejected') throw preparacion.reason
  await cargarObras(base, preparacion.value, version, ahora)
  return true
}
