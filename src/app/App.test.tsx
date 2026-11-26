import 'fake-indexeddb/auto'
import { renderToString } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { crearBase } from '../data/base.ts'
import { ProveedorBase } from '../data/BaseContexto.tsx'
import { iniciarIdiomas } from '../i18n/idiomas.ts'
import { Marco } from './App.tsx'

describe('Marco', () => {
  it('pinta el menú lateral y la barra inferior con el inicio marcado', async () => {
    const idiomas = await iniciarIdiomas('es')

    const html = renderToString(
      <I18nextProvider i18n={idiomas}>
        <ProveedorBase base={crearBase('solfa-marco')}>
          <Marco />
        </ProveedorBase>
      </I18nextProvider>,
    )

    // Menú lateral (PC) y barra inferior (móvil): el CSS muestra uno según el ancho.
    const NAVEGACIONES = 2
    expect(html.match(/<nav /g)).toHaveLength(NAVEGACIONES)
    expect(html.match(/href="#\/inicio" aria-current="page"/g)).toHaveLength(NAVEGACIONES)
  })
})
