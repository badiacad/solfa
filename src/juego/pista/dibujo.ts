import { Application, Container, Graphics, Text } from 'pixi.js'
import { ICONO_CATEGORIA, TONO_CATEGORIA, type CategoriaResultado } from '../categoria.ts'
import type { Disposicion } from './disposicion.ts'

/**
 * Dibujo de la pista con PixiJS (S2): pinta una `Disposicion` en cada fotograma. No calcula nada; la geometría
 * está en `disposicion.ts`. Los textos (trastes y números de compás) se reutilizan para no crearlos en cada
 * fotograma.
 */

export interface ColoresPista {
  cuerda: string
  nota: string
  sobreNota: string
  notaPasada: string
  dorado: string
  compas: string
  textoSuave: string
  correcto: string
  aviso: string
  inactivo: string
}

/** Tokens del tema de cada color (src/ui/theme.css). */
const TOKENS: Record<keyof ColoresPista, string> = {
  cuerda: '--color-texto-inactivo',
  nota: '--color-acento',
  sobreNota: '--color-sobre-acento',
  notaPasada: '--color-nota-pasada',
  dorado: '--color-dorado',
  compas: '--color-borde-fuerte',
  textoSuave: '--color-texto-suave',
  correcto: '--color-correcto',
  aviso: '--color-aviso',
  inactivo: '--color-texto-inactivo',
}

/** Color de cada resultado (ui.md §4.1). */
function colorDe(categoria: CategoriaResultado, colores: ColoresPista): string {
  return colores[TONO_CATEGORIA[categoria]]
}

/**
 * Colores del tema ya resueltos (`dentroDe` debe estar ya en la página, o el navegador no los calcula) (los tokens usan `light-dark()`, que PixiJS no entiende): se aplican a un
 * elemento oculto y se lee el color que calcula el navegador.
 */
export function coloresDelTema(dentroDe: HTMLElement): ColoresPista {
  const muestra = document.createElement('span')
  muestra.hidden = true
  dentroDe.append(muestra)
  const resolver = (token: string) => {
    muestra.style.color = `var(${token})`
    return getComputedStyle(muestra).color
  }
  const colores = Object.fromEntries(Object.entries(TOKENS).map(([clave, token]) => [clave, resolver(token)])) as unknown as ColoresPista
  muestra.remove()
  return colores
}

const ANCHO_LINEA_TOQUE = 3
const ANCHO_ANILLO = 3
const SEPARACION_ANILLO = 4
const ANCHO_COMPAS = 1
const PROPORCION_TEXTO_NOTA = 1.05
const TAMANO_NUMERO_COMPAS = 13
const TAMANO_ICONO = 15
const SEPARACION_ICONO = 12
const ALTO_NUMERO_COMPAS = 18
const FUENTE = 'Source Sans 3 Variable, system-ui, sans-serif'

export interface DibujoPista {
  /** Tras `destruir()` no hace nada. */
  dibujar(disposicion: Disposicion, colores: ColoresPista): void
  destruir(): void
}

/**
 * Crea el lienzo dentro de `contenedor`, que marca su tamaño. `colores` debe ser el mismo objeto mientras no cambie
 * el tema: al cambiar, se vuelven a pintar los textos.
 */
export async function crearDibujoPista(contenedor: HTMLElement): Promise<DibujoPista> {
  const app = new Application()
  await app.init({ resizeTo: contenedor, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: window.devicePixelRatio })
  contenedor.append(app.canvas)

  const fondo = new Graphics()
  const notas = new Graphics()
  const textos = new Container()
  app.stage.addChild(fondo, notas, textos)
  const trastes = new Map<number, Text>()
  const numerosCompas = new Map<number, Text>()
  const iconos = new Map<number, Text>()

  let coloresPrevios: ColoresPista | null = null
  let destruido = false

  /**
   * Texto reutilizado: cambiar su estilo obliga a PixiJS a rasterizarlo otra vez, así que solo se toca cuando
   * cambia de verdad (el tamaño al pasar a esperada, el color al cambiar de tema).
   */
  const textoDe = (cache: Map<number, Text>, clave: number, contenido: string, color: string, tamano: number): Text => {
    let texto = cache.get(clave)
    if (!texto) {
      texto = new Text({ text: contenido, style: { fontFamily: FUENTE, fontWeight: '600', fill: color, fontSize: tamano } })
      texto.anchor.set(0.5)
      cache.set(clave, texto)
      textos.addChild(texto)
    }
    if (texto.text !== contenido) texto.text = contenido
    if (texto.style.fontSize !== tamano) texto.style.fontSize = tamano
    texto.visible = true
    return texto
  }

  return {
    dibujar({ lineaToqueX, cuerdas, notas: notasPista, compases }, colores) {
      if (destruido) return
      if (coloresPrevios !== colores) {
        // Tema nuevo: los textos guardados tienen el color del anterior.
        for (const texto of trastes.values()) texto.style.fill = colores.sobreNota
        for (const texto of numerosCompas.values()) texto.style.fill = colores.textoSuave
        // El color de cada icono depende de su resultado: se crean de nuevo con el tema nuevo.
        for (const icono of iconos.values()) icono.destroy()
        iconos.clear()
        coloresPrevios = colores
      }
      const alto = app.screen.height
      fondo.clear()
      for (const compas of compases) fondo.rect(compas.x, 0, ANCHO_COMPAS, alto).fill(colores.compas)
      for (const cuerda of cuerdas) fondo.rect(0, cuerda.y - cuerda.grosor / 2, app.screen.width, cuerda.grosor).fill(colores.cuerda)
      fondo.rect(lineaToqueX - ANCHO_LINEA_TOQUE / 2, 0, ANCHO_LINEA_TOQUE, alto).fill(colores.dorado)

      for (const texto of [...trastes.values(), ...numerosCompas.values(), ...iconos.values()]) texto.visible = false
      notas.clear()
      for (const nota of notasPista) {
        if (nota.estado === 'esperada') notas.circle(nota.x, nota.y, nota.radio + SEPARACION_ANILLO).stroke({ width: ANCHO_ANILLO, color: colores.dorado })
        const relleno = nota.categoria ? colorDe(nota.categoria, colores) : nota.estado === 'pasada' ? colores.notaPasada : colores.nota
        notas.circle(nota.x, nota.y, nota.radio).fill(relleno)
        if (nota.categoria) {
          // Color e icono, nunca solo color (U7): el icono va encima de la nota.
          const icono = textoDe(iconos, nota.i, ICONO_CATEGORIA[nota.categoria], relleno, TAMANO_ICONO)
          icono.position.set(nota.x, nota.y - nota.radio - SEPARACION_ICONO)
        }
        textoDe(trastes, nota.i, String(nota.traste), colores.sobreNota, Math.round(nota.radio * PROPORCION_TEXTO_NOTA)).position.set(nota.x, nota.y)
      }
      for (const compas of compases) {
        textoDe(numerosCompas, compas.numero, String(compas.numero), colores.textoSuave, TAMANO_NUMERO_COMPAS).position.set(compas.x, ALTO_NUMERO_COMPAS / 2)
      }
    },
    destruir() {
      if (destruido) return
      destruido = true
      app.destroy(true, { children: true })
    },
  }
}
