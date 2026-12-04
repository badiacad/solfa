import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './app/App.tsx'
import { cargarCatalogoIncluido } from './contenido/cargarCatalogo.ts'
import { crearBase } from './data/base.ts'
import { ProveedorBase } from './data/BaseContexto.tsx'
import { iniciarIdiomas } from './i18n/idiomas.ts'
import { ActualizacionPwa } from './pwa/ActualizacionPwa.tsx'
import { SincronizacionProvider } from './sync/SincronizacionContexto.tsx'
import './ui/theme.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('No se encuentra el elemento #root en index.html')
}

// iniciarIdiomas no rechaza: si un idioma no carga, i18next usa el español (respaldo).
const idiomas = await iniciarIdiomas()
const base = crearBase()
// El grado 1 viene dentro de la app (M2); si la base no se puede escribir, la app sigue y el temario sale vacío.
await cargarCatalogoIncluido(base).catch((error: unknown) => {
  console.error('No se ha podido cargar el catálogo incluido', error)
  return false
})

createRoot(rootElement).render(
  <StrictMode>
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <SincronizacionProvider>
          <App />
        </SincronizacionProvider>
      </ProveedorBase>
      <ActualizacionPwa />
    </I18nextProvider>
  </StrictMode>,
)
