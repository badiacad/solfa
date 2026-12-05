// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ajustesAlphaTab } from './ajustes.ts'

afterEach(() => vi.restoreAllMocks())

const fuenteDe = (ajustes: ReturnType<typeof ajustesAlphaTab>) => ajustes.display!.resources!.tablatureFont as { families: string[] }

function simular(fontFamily: string) {
  return vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({ color: 'rgb(1, 2, 3)', fontFamily, fontSize: '14px' }) as CSSStyleDeclaration)
}

describe('ajustesAlphaTab', () => {
  it('no separa por la coma de una familia entre comillas', () => {
    simular('"Foo, Bar", serif')

    expect(fuenteDe(ajustesAlphaTab(document.createElement('div'), '/f.woff2')).families).toEqual([String.raw`Foo\,\ Bar`, 'serif'])
  })

  it('usa una sola sonda fuera del contenedor y la quita', () => {
    simular('system-ui')
    const contenedor = document.createElement('div')
    document.body.append(contenedor)
    const anadir = vi.spyOn(document.body, 'append')

    ajustesAlphaTab(contenedor, '/f.woff2')

    expect(anadir).toHaveBeenCalledTimes(1)
    expect(contenedor.childElementCount).toBe(0)
    expect(document.body.children).toHaveLength(1)
    contenedor.remove()
  })
})
