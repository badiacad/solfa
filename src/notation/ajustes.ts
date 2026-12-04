import type { AlphaTabApi, json, Settings } from '@coderline/alphatab'

type FontJson = json.FontJson

/** `SettingsJson` no se exporta: es la parte JSON de lo que acepta el constructor de la API. */
export type AjustesJson = Exclude<ConstructorParameters<typeof AlphaTabApi>[1], Settings>

/**
 * Ajustes de alphaTab con el sistema de diseño (D11): los colores y las fuentes salen de los tokens de
 * `src/ui/theme.css`, resueltos al tema que esté activo (claro u oscuro, `data-tema` o el del dispositivo).
 */

/** Pentagrama y tablatura juntos (V4-D5). */
const PERFIL_PENTAGRAMA_Y_TABLATURA = 'ScoreTab'

/** Un token se lee del estilo calculado de una sonda: así `light-dark()` y `var()` llegan ya resueltos. */
interface Estilo {
  color: string
  fuente: string
  tamano: number
}

/**
 * Lee todos los estilos de una vez con una sola sonda, oculta y fuera del contenedor de alphaTab (un solo reflow):
 * los tokens cuelgan de <html>, así que no hace falta medirlos dentro del contenedor.
 */
function leerEstilos(documento: Document, pedidos: Partial<CSSStyleDeclaration>[]): Estilo[] {
  const sonda = documento.createElement('div')
  Object.assign(sonda.style, { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' })
  const elementos = pedidos.map((propiedades) => {
    const elemento = documento.createElement('span')
    Object.assign(elemento.style, propiedades)
    return sonda.appendChild(elemento)
  })
  documento.body.append(sonda)
  try {
    return elementos.map((elemento) => {
      const calculado = getComputedStyle(elemento)
      return { color: calculado.color, fuente: calculado.fontFamily, tamano: Number.parseFloat(calculado.fontSize) }
    })
  } finally {
    sonda.remove()
  }
}

/**
 * alphaTab pone los nombres de fuente en el CSS tal cual (solo cita los que llevan espacios) y comprueba la carga con
 * `document.fonts.check('1em <nombre>')`, que rechaza un nombre sin comillas con una cifra suelta ("Source Sans 3").
 * Escapando los espacios (`Source\ Sans\ 3`) es un identificador CSS válido en los dos sitios (y las comas, por lo mismo).
 */
function escaparNombre(nombre: string): string {
  return nombre.trim().replace(/^["']|["']$/g, '').replace(/[ ,]/g, String.raw`\$&`)
}

/** Separa por comas sin romper las familias entre comillas (`"Foo, Bar", serif`). */
const FAMILIA = /(?:"[^"]*"|'[^']*'|[^,"'])+/g

function fuenteDe({ fuente, tamano }: Estilo): FontJson {
  return { families: (fuente.match(FAMILIA) ?? []).map(escaparNombre), size: tamano, style: 'Plain', weight: 'Regular' }
}

const pedirColor = (token: string) => ({ color: `var(--color-${token})` })
const pedirFuente = (familia: string, tamano: string) => ({ fontFamily: `var(--font-${familia})`, fontSize: `var(--text-${tamano})` })

/** Ajustes de dibujo para el tema actual del contenedor. `fuenteNotacion` es la URL (propia) de la fuente Bravura. */
export function ajustesAlphaTab(contenedor: HTMLElement, fuenteNotacion: string): AjustesJson {
  const [texto, textoSuave, textoInactivo, acentoTexto, tabulatura, titulo, subtitulo] = leerEstilos(contenedor.ownerDocument, [
    pedirColor('texto'),
    pedirColor('texto-suave'),
    pedirColor('texto-inactivo'),
    pedirColor('acento-texto'),
    pedirFuente('interfaz', 'secundario'),
    pedirFuente('titulos', 'titulo1'),
    pedirFuente('titulos', 'titulo2'),
  ]) as [Estilo, Estilo, Estilo, Estilo, Estilo, Estilo, Estilo]
  return {
    core: {
      // Bravura se sirve desde la propia app (y entra en la precaché): nada de CDN ni de carpeta `font/` aparte.
      smuflFontSources: new Map([['woff2', fuenteNotacion]]),
    },
    display: {
      staveProfile: PERFIL_PENTAGRAMA_Y_TABLATURA,
      resources: {
        mainGlyphColor: texto.color,
        secondaryGlyphColor: textoSuave.color,
        scoreInfoColor: texto.color,
        staffLineColor: textoInactivo.color,
        barSeparatorColor: textoSuave.color,
        barNumberColor: acentoTexto.color,
        tablatureFont: fuenteDe(tabulatura),
        elementFonts: new Map([
          ['ScoreTitle', fuenteDe(titulo)],
          ['ScoreSubTitle', fuenteDe(subtitulo)],
        ]),
      },
    },
  }
}
