import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Sin procesar CSS, Vitest devuelve vacío el `?raw` de theme.css que usa theme.test.ts.
    css: true,
  },
})
