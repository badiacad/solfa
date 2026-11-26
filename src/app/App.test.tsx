import { renderToString } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { iniciarIdiomas } from '../i18n/idiomas.ts'
import { Marco } from './App.tsx'

describe('Marco', () => {
  it('abre en el inicio con el menú lateral y la barra inferior', async () => {
    const idiomas = await iniciarIdiomas('es')

    const html = renderToString(
      <I18nextProvider i18n={idiomas}>
        <Marco />
      </I18nextProvider>,
    )

    expect(html).toMatch(/<h1[^>]*>Inicio<\/h1>/)
    // Menú lateral (PC) y barra inferior (móvil): el CSS muestra uno según el ancho.
    const NAVEGACIONES = 2
    expect(html.match(/<nav /g)).toHaveLength(NAVEGACIONES)
    expect(html.match(/aria-current="page"/g)).toHaveLength(NAVEGACIONES)
  })
})
