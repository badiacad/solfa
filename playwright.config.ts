import { defineConfig, devices } from '@playwright/test'

const HOST_PREVIEW = '127.0.0.1'
const PUERTO_PREVIEW = 4173
const URL_BASE = `http://${HOST_PREVIEW}:${PUERTO_PREVIEW}`
const ESPERA_SERVIDOR_MS = 120_000

/** Vacías, ganan a las del `.env` (Vite da prioridad a las del proceso). */
const SIN_FIREBASE = {
  VITE_FIREBASE_API_KEY: '',
  VITE_FIREBASE_AUTH_DOMAIN: '',
  VITE_FIREBASE_PROJECT_ID: '',
  VITE_FIREBASE_APP_ID: '',
}

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: URL_BASE,
    // Los e2e comprueban los textos en español; los de idioma fijan el suyo con test.use({ locale }).
    locale: 'es-ES',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --host ${HOST_PREVIEW} --port ${PUERTO_PREVIEW} --strictPort`,
    url: URL_BASE,
    timeout: ESPERA_SERVIDOR_MS,
    // Los e2e no usan tu `.env`: sin Firebase, la cuenta sale "Sin configurar" y nada sale a la red.
    env: SIN_FIREBASE,
  },
})
