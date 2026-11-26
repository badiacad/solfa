import { describe, expect, it } from 'vitest'
import tokens from '../../design/tokens.json'
import themeCss from './theme.css?raw'

type NombreColor = keyof typeof tokens.color.claro

function aVariableCss(nombre: string): string {
  const conGuiones = nombre.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)
  return `--color-${conGuiones}`
}

const nombresDeColor = Object.keys(tokens.color.claro) as NombreColor[]

describe('theme.css', () => {
  it('tiene los mismos colores en los dos temas de tokens.json', () => {
    expect(Object.keys(tokens.color.oscuro).sort()).toEqual([...nombresDeColor].sort())
  })

  it.each(nombresDeColor)('declara %s con su valor claro y oscuro', (nombre) => {
    const claro = tokens.color.claro[nombre]
    const oscuro = tokens.color.oscuro[nombre]

    expect(themeCss).toContain(`${aVariableCss(nombre)}: light-dark(${claro}, ${oscuro});`)
  })

  it('no declara colores que no estén en tokens.json', () => {
    const declaradas = [...themeCss.matchAll(/(--color-[a-z-]+):/g)].map(([, variable]) => variable)

    expect(declaradas.sort()).toEqual(nombresDeColor.map(aVariableCss).sort())
  })

  // El botón usa el tamaño de cuerpo con peso 600: no tiene variable propia.
  const estilosDeTexto = Object.entries(tokens.texto).filter(
    ([nombre, estilo]) => typeof estilo === 'object' && nombre !== 'boton',
  ) as [string, { tamano: number }][]

  it.each(estilosDeTexto)('declara el tamaño de texto %s', (nombre, { tamano }) => {
    expect(themeCss).toContain(`--text-${nombre}: ${tamano}px;`)
  })

  it('declara la zona táctil mínima y los márgenes laterales de tokens.json', () => {
    expect(themeCss).toContain(`--spacing-tactil: ${tokens.zonaTactilMinima}px;`)
    expect(themeCss).toContain(`--spacing-margen-movil: ${tokens.margenLateral.movil}px;`)
    expect(themeCss).toContain(`--spacing-margen-pc: ${tokens.margenLateral.pc}px;`)
  })

  it('la escala de espacios de tokens.json es múltiplo de la base de 4 px', () => {
    expect(themeCss).toContain('--spacing: 4px;')
    expect(tokens.espacio.every((valor) => valor % 4 === 0)).toBe(true)
  })

  it('declara los radios de tokens.json', () => {
    expect(themeCss).toContain(`--radius-boton: ${tokens.radio.boton}px;`)
    expect(themeCss).toContain(`--radius-tarjeta: ${tokens.radio.tarjeta}px;`)
  })

  it('declara la curva y las duraciones de movimiento de tokens.json', () => {
    expect(themeCss).toContain(`--ease-solfa: ${tokens.movimiento.curva};`)
    expect(themeCss).toContain(`--duracion-rapida: ${tokens.movimiento.rapido}ms;`)
    expect(themeCss).toContain(`--duracion-normal: ${tokens.movimiento.normal}ms;`)
    expect(themeCss).toContain(`--duracion-lenta: ${tokens.movimiento.lento}ms;`)
  })

  it('no carga fuentes de Google', () => {
    expect(themeCss).not.toContain('fonts.googleapis.com')
  })
})
