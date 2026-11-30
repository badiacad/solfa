import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BarraProgreso, EtiquetaSeccion, Estrellas, FilaLista, Tarjeta } from './Bloques.tsx'
import { Boton } from './Boton.tsx'
import { Selector } from './Selector.tsx'

const etiquetaEstrellas = (n: number) => `${n} de 3 estrellas`

function contarEstrellasLlenas(html: string): number {
  return html.match(/class="fill-dorado"/g)?.length ?? 0
}

describe('Boton', () => {
  it('es principal y de tipo button por defecto', () => {
    const html = renderToString(<Boton>Continuar</Boton>)

    expect(html).toContain('type="button"')
    expect(html).toContain('bg-acento')
    expect(html).toContain('text-sobre-acento')
  })

  it.each([
    ['secundario', 'border-acento'],
    ['texto', 'text-acento-texto'],
    ['icono', 'size-tactil'],
  ] as const)('aplica la variante %s', (variante, clase) => {
    expect(renderToString(<Boton variante={variante}>x</Boton>)).toContain(clase)
  })

  it('respeta un type explícito', () => {
    expect(renderToString(<Boton type="submit">Enviar</Boton>)).toContain('type="submit"')
  })

  it('se deshabilita con los colores de bloqueo', () => {
    const html = renderToString(<Boton disabled>Bloqueado</Boton>)

    expect(html).toContain('disabled=""')
    expect(html).toContain('disabled:bg-borde')
  })

  it('con asChild pinta un enlace con aspecto de botón', () => {
    const html = renderToString(
      <Boton asChild>
        <a href="/leccion">Continuar</a>
      </Boton>,
    )

    expect(html).toMatch(/^<a [^>]*href="\/leccion"/)
    expect(html).toContain('bg-acento')
    expect(html).not.toContain('<button')
  })

  it.each([
    ['principal', 'h-boton'],
    ['secundario', 'h-boton'],
    ['texto', 'h-tactil'],
    ['icono', 'size-tactil'],
  ] as const)('la variante %s mide al menos la zona táctil (%s)', (variante, clase) => {
    expect(renderToString(<Boton variante={variante}>x</Boton>)).toContain(clase)
  })

  it('con asChild y disabled bloquea el enlace', () => {
    const html = renderToString(
      <Boton asChild disabled>
        <a href="/leccion">Continuar</a>
      </Boton>,
    )

    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain('aria-disabled:pointer-events-none')
    expect(html).toContain('aria-disabled:bg-borde')
  })
})

describe('Selector', () => {
  const opciones = [
    { valor: 'practica', etiqueta: 'Práctica' },
    { valor: 'actuacion', etiqueta: 'Actuación' },
  ] as const

  it('marca solo la opción activa', () => {
    const html = renderToString(
      <Selector etiqueta="Modo" opciones={opciones} valor="actuacion" alCambiar={() => {}} />,
    )

    expect(html).toContain('aria-label="Modo"')
    const activas = html.split('<button').filter((boton) => boton.includes('data-state="on"'))
    expect(activas).toHaveLength(1)
    expect(activas[0]).toContain('>Actuación</button>')
    expect(activas[0]).toContain('aria-checked="true"')
    expect(html).toContain('role="radiogroup"')
  })

  it('usa la forma de pastillas', () => {
    const html = renderToString(
      <Selector etiqueta="Objetivo" opciones={opciones} valor="practica" alCambiar={() => {}} forma="pastillas" />,
    )

    expect(html).toContain('rounded-full')
  })

  it('apaga las opciones desactivadas', () => {
    const html = renderToString(
      <Selector
        etiqueta="Modo"
        opciones={[opciones[0], { ...opciones[1], desactivada: true }]}
        valor="practica"
        alCambiar={() => {}}
      />,
    )

    const botones = html.split('<button').slice(1)
    expect(botones[0]).not.toContain('disabled=""')
    expect(botones[1]).toContain('disabled=""')
    expect(botones[1]).toContain('disabled:text-texto-inactivo')
  })
})

describe('Bloques', () => {
  it('Tarjeta usa superficie, borde y radio de tarjeta', () => {
    expect(renderToString(<Tarjeta>x</Tarjeta>)).toContain('rounded-tarjeta border border-borde bg-superficie')
  })

  it('EtiquetaSeccion va en mayúsculas y dorado', () => {
    expect(renderToString(<EtiquetaSeccion>Lección 3</EtiquetaSeccion>)).toContain('uppercase')
  })

  it.each([
    [66, '66'],
    [-5, '0'],
    [140, '100'],
    [33.6, '34'],
    [Number.NaN, '0'],
  ])('BarraProgreso con %s %% informa %s', (porcentaje, esperado) => {
    const html = renderToString(<BarraProgreso porcentaje={porcentaje} etiqueta="Objetivo de hoy" />)

    expect(html).toContain('role="progressbar"')
    expect(html).toContain(`aria-valuenow="${esperado}"`)
    expect(html).toContain(`width:${esperado}%`)
  })

  it.each([
    [2, 2],
    [0, 0],
    [5, 3],
    [-1, 0],
    [2.7, 2],
    [Number.NaN, 0],
  ])('Estrellas con %s pinta %s llenas', (conseguidas, llenas) => {
    const html = renderToString(<Estrellas conseguidas={conseguidas} etiqueta={etiquetaEstrellas} />)

    expect(contarEstrellasLlenas(html)).toBe(llenas)
    expect(html).toContain(`aria-label="${llenas} de 3 estrellas"`)
  })

  it('FilaLista bloqueada queda en gris y marcada como no disponible', () => {
    const html = renderToString(<FilaLista icono="·" titulo="Lección 4" detalle="Se abre al superar la 3" bloqueada />)

    expect(html).toContain('text-texto-inactivo')
    expect(html).toContain('aria-disabled="true"')
  })

  it('FilaLista abierta muestra el detalle en texto suave', () => {
    const html = renderToString(<FilaLista icono="·" titulo="Punto débil" detalle="2 min" />)

    expect(html).toContain('text-texto-suave')
    expect(html).not.toContain('aria-disabled')
  })
})
