// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listaDeObra, rutaNotasDe, textoJson } from '../src/contenido/importarMusicXml.ts'

const SCRIPT = join(import.meta.dirname, 'contenido.ts')
const partituraPrueba = readFileSync(join(import.meta.dirname, '..', 'src', 'contenido', 'partitura-prueba.musicxml'), 'utf8')
const RUTA_OBRA = 'content/gtr/g1/obras/prueba.musicxml'
const RUTA_OTRA_OBRA = 'content/gtr/g1/obras/otra.musicxml'

describe('npm run contenido (scripts/contenido.ts)', () => {
  let raiz = ''
  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), 'solfa-contenido-'))
    mkdirSync(join(raiz, 'content', 'gtr', 'g1', 'obras'), { recursive: true })
  })
  afterEach(() => rmSync(raiz, { recursive: true, force: true }))

  const ejecutar = () => spawnSync(process.execPath, [SCRIPT, raiz], { encoding: 'utf8' })
  const sinTraste = partituraPrueba.replace('<fret>0</fret>', '')

  it('escribe el .notas.json de cada MusicXML, formateado y con salto de línea final', () => {
    writeFileSync(join(raiz, RUTA_OBRA), partituraPrueba, 'utf8')
    const resultado = ejecutar()
    expect(resultado.status, resultado.stderr).toBe(0)
    expect(resultado.stdout).toContain('1 obras, 0 con error')
    const escrito = readFileSync(join(raiz, rutaNotasDe(RUTA_OBRA)), 'utf8')
    expect(escrito).toBe(textoJson(listaDeObra(RUTA_OBRA, partituraPrueba)))
    expect(escrito.endsWith('}\n')).toBe(true)
  })

  it('termina con error y no escribe el .notas.json de un MusicXML que falla', () => {
    writeFileSync(join(raiz, RUTA_OBRA), sinTraste, 'utf8')
    const resultado = ejecutar()
    expect(resultado.status).toBe(1)
    expect(resultado.stderr).toContain('falta la cuerda o el traste')
    expect(existsSync(join(raiz, rutaNotasDe(RUTA_OBRA)))).toBe(false)
  })

  it('con dos obras, una buena y una mala: escribe la buena, no la mala y termina con error', () => {
    writeFileSync(join(raiz, RUTA_OBRA), partituraPrueba, 'utf8')
    writeFileSync(join(raiz, RUTA_OTRA_OBRA), sinTraste, 'utf8')
    const resultado = ejecutar()
    expect(resultado.status).toBe(1)
    expect(resultado.stdout).toContain('2 obras, 1 con error')
    expect(existsSync(join(raiz, rutaNotasDe(RUTA_OBRA)))).toBe(true)
    expect(existsSync(join(raiz, rutaNotasDe(RUTA_OTRA_OBRA)))).toBe(false)
  })

  it('sin obras termina bien y no escribe nada', () => {
    const resultado = ejecutar()
    expect(resultado.status).toBe(0)
    expect(resultado.stdout).toContain('0 obras, 0 con error')
  })
})
