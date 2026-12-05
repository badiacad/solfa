import { LECCIONES } from '../../content/gtr/g1/paquete.ts'
import { listaDesdeMusicXml, textoJson } from './importarMusicXml.ts'
import type { ObraPaquete } from './obras.ts'
import xmlPrueba from './partitura-prueba.musicxml?raw'

/** Lección sugerida de la obra de prueba: la primera del paquete. */
export const LECCION_DE_PRUEBA = LECCIONES[0]?.id ?? ''

/** Obra de prueba solo para los tests (no entra en el paquete publicado). */
export function obraDePrueba(cambios: Partial<ObraPaquete> = {}): ObraPaquete {
  const nombre = cambios.nombre ?? 'prueba'
  return {
    nombre,
    leccionSugerida: LECCION_DE_PRUEBA,
    fuente: 'Obra de prueba',
    licencia: 'GPL-3.0-or-later',
    musicxml: xmlPrueba,
    notasJson: textoJson(listaDesdeMusicXml(xmlPrueba, 'gtr', `obra.${nombre}.gtr`)),
    ...cambios,
  }
}
