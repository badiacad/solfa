import { EJERCICIOS, LECCIONES, OBRAS, PAQUETE, PRUEBA, VERSION_CONTENIDO } from '../../content/gtr/g1/paquete.ts'
import { huellaSha256 } from '../comun/huella.ts'
import type { BaseSolfa } from '../data/base.ts'
import type { Archivo, Elemento, ListaNotas } from '../data/esquema.ts'
import { GRADO_ACTUAL as GRADO, INSTRUMENTO_ACTUAL as INSTRUMENTO } from './catalogoActual.ts'
import { type EjercicioFuente, generarListaNotas } from './generar.ts'
import { type ObraPaquete, type ObraPreparada, prepararObras } from './obras.ts'

const TIPO_MIME_MUSICXML = 'application/vnd.recordare.musicxml+xml'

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
  return { id, huella, formato: 'musicxml', contenido: new Blob([obra.musicxml], { type: TIPO_MIME_MUSICXML }) }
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

/**
 * Carga en la base local el paquete del grado 1 de guitarra, que viene dentro de la app (M2).
 * Solo escribe si la versión efectiva (constante + huella de las obras) es distinta de la guardada, en una transacción (todo o nada):
 * antes borra lo que había del paquete, para que no queden lecciones, ejercicios u obras retirados (con su archivo y su lista). El progreso no se toca.
 * Las obras (V4.4) se guardan con su MusicXML como `Archivo`, su lista de notas validada y su elemento. Devuelve si ha escrito.
 */
export async function cargarCatalogoIncluido(
  base: BaseSolfa,
  ahora: Date = new Date(),
  obrasPaquete: readonly ObraPaquete[] = OBRAS,
): Promise<boolean> {
  const obras = prepararObras(obrasPaquete, LECCIONES, INSTRUMENTO)
  const version = await versionEfectiva(obrasPaquete)
  const archivos = await Promise.all(obras.map(async (obra) => archivoDeObra(obra, await huellaSha256(obra.obra.musicxml))))
  const listas = listasDelPaquete(EJERCICIOS, obras)
  const elementos = elementosDelPaquete(EJERCICIOS, obras)

  return base.transaction('rw', [base.paquetes, base.lecciones, base.pruebasNivel, base.elementos, base.listasNotas, base.archivos], async () => {
    if ((await base.paquetes.get(PAQUETE))?.versionContenido === version) return false
    const anteriores = await base.elementos.where('paquete').equals(PAQUETE).toArray()
    await base.listasNotas.bulkDelete(anteriores.map((elemento) => elemento.id))
    await base.archivos.bulkDelete(anteriores.flatMap((elemento) => (elemento.archivoOriginal ? [elemento.archivoOriginal] : [])))
    await base.elementos.bulkDelete(anteriores.map((elemento) => elemento.id))
    await base.lecciones.where('paquete').equals(PAQUETE).delete()
    await base.pruebasNivel.filter((prueba) => prueba.paquete === PAQUETE).delete()
    await base.lecciones.bulkPut([...LECCIONES])
    await base.pruebasNivel.put({ ...PRUEBA, elementos: [...PRUEBA.elementos] })
    await base.elementos.bulkPut(elementos)
    await base.listasNotas.bulkPut(listas)
    await base.archivos.bulkPut(archivos)
    await base.paquetes.put({
      id: PAQUETE,
      instrumento: INSTRUMENTO,
      grado: GRADO,
      versionContenido: version,
      descargadoEn: ahora.toISOString(),
      tamanoBytes: 0, // incluido en la app: no se descarga
    })
    return true
  })
}
