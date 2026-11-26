import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './app/App.tsx'
import { iniciarIdiomas } from './i18n/idiomas.ts'
import './ui/theme.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('No se encuentra el elemento #root en index.html')
}

// iniciarIdiomas no rechaza: si un idioma no carga, i18next usa el español (respaldo).
const idiomas = await iniciarIdiomas()

createRoot(rootElement).render(
  <StrictMode>
    <I18nextProvider i18n={idiomas}>
      <App />
    </I18nextProvider>
  </StrictMode>,
)
