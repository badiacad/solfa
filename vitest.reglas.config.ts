import { defineConfig } from 'vitest/config'

// Tests de las reglas de Firestore: necesitan el emulador, así que no entran en `npm test` (ver `vite.config.ts`).
export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false, // comparten un solo emulador: sus clearFirestore y sus reglas se pisarían
    include: ['reglas/**/*.test.ts'],
    testTimeout: 20000,
    hookTimeout: 30000,
  },
})
