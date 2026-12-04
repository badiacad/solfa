// Genera `<nombre>.notas.json` junto a cada `content/**/obras/<nombre>.musicxml` (V4.3). Uso: `npm run contenido [raíz]`.
// La raíz (por defecto, el repositorio) solo la cambian los tests.
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listaDeObra, PATRON_OBRAS, rutaNotasDe, textoJson } from '../src/contenido/importarMusicXml.ts'

const raiz = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)))
const carpetaContenido = join(raiz, 'content')
const rutas = globSync(PATRON_OBRAS, { cwd: raiz }).map((ruta) => ruta.replaceAll('\\', '/'))
let fallos = 0

/**
 * Ruta absoluta del destino, solo si queda dentro de `content/`. Defensa en profundidad: `rutaNotasDe` ya cambia solo la
 * extensión de una ruta que viene de un glob dentro de `content/`, así que hoy no debería fallar nunca.
 */
function destinoSeguro(ruta: string): string {
  const destino = resolve(raiz, rutaNotasDe(ruta))
  const dentro = relative(carpetaContenido, destino)
  if (dentro.startsWith('..') || isAbsolute(dentro)) throw new Error(`el destino ${destino} queda fuera de content/`)
  return destino
}

for (const ruta of rutas) {
  try {
    const lista = listaDeObra(ruta, readFileSync(resolve(raiz, ruta), 'utf8'))
    writeFileSync(destinoSeguro(ruta), textoJson(lista), 'utf8')
    console.log(`${ruta}: ${lista.notas.length} notas`)
  } catch (error) {
    fallos += 1
    console.error(`${ruta}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`${rutas.length} obras, ${fallos} con error`)
process.exitCode = fallos > 0 ? 1 : 0
