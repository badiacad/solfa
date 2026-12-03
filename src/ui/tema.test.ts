import { describe, expect, it } from 'vitest'
import { aplicarTema } from './tema.ts'

function raiz(inicial?: string) {
  const dataset: DOMStringMap = {}
  if (inicial) dataset.tema = inicial
  return { dataset }
}

describe('aplicarTema (U2)', () => {
  it.each(['claro', 'oscuro'] as const)('fija el tema %s', (tema) => {
    const elemento = raiz()

    aplicarTema(elemento, tema)

    expect(elemento.dataset.tema).toBe(tema)
  })

  it('en automático quita el atributo para seguir al dispositivo', () => {
    const elemento = raiz('oscuro')

    aplicarTema(elemento, 'auto')

    expect(elemento.dataset.tema).toBeUndefined()
  })

  it('sin ajustes todavía, sigue al dispositivo', () => {
    const elemento = raiz('claro')

    aplicarTema(elemento, undefined)

    expect(elemento.dataset.tema).toBeUndefined()
  })
})
