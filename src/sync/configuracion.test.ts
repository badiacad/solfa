import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from './configuracion.ts'

const COMPLETA = {
  VITE_FIREBASE_API_KEY: 'clave-de-prueba',
  VITE_FIREBASE_AUTH_DOMAIN: 'prueba.example.test',
  VITE_FIREBASE_PROJECT_ID: 'proyecto-de-prueba',
  VITE_FIREBASE_APP_ID: 'app-de-prueba',
}

describe('configuración de Firebase', () => {
  it('lee las cuatro variables', () => {
    expect(leerConfiguracion(COMPLETA)).toEqual({
      apiKey: 'clave-de-prueba',
      authDomain: 'prueba.example.test',
      projectId: 'proyecto-de-prueba',
      appId: 'app-de-prueba',
    })
  })

  it('quita los espacios de los extremos', () => {
    expect(leerConfiguracion({ ...COMPLETA, VITE_FIREBASE_APP_ID: '  app-de-prueba \n' })?.appId).toBe('app-de-prueba')
  })

  it.each(Object.keys(COMPLETA))('sin %s no hay configuración', (variable) => {
    const { [variable as keyof typeof COMPLETA]: _quitada, ...resto } = COMPLETA
    expect(leerConfiguracion(resto)).toBeNull()
  })

  it('una variable vacía o que no es texto cuenta como que falta', () => {
    expect(leerConfiguracion({ ...COMPLETA, VITE_FIREBASE_API_KEY: '   ' })).toBeNull()
    expect(leerConfiguracion({ ...COMPLETA, VITE_FIREBASE_PROJECT_ID: true })).toBeNull()
    expect(leerConfiguracion({})).toBeNull()
  })
})
