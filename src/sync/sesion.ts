/** Lo que la app sabe de la cuenta: solo lo que se enseña en pantalla (R5: aún no se sincroniza nada). */
export interface Cuenta {
  nombre: string | null
  correo: string | null
}

/** Las piezas de Firebase Auth que usa la sesión; se inyectan para probarla sin red. */
export interface ProveedorSesion {
  observar: (alCambiar: (cuenta: Cuenta | null) => void, alFallar: (error: unknown) => void) => () => void
  entrarConVentana: () => Promise<void>
  entrarConRedireccion: () => Promise<void>
  salir: () => Promise<void>
}

/** Errores de Firebase con los que la ventana de Google no puede abrirse y se pasa a la redirección. */
const VENTANA_NO_DISPONIBLE = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'])
/** Errores que solo dicen que el usuario cerró la ventana: no son un fallo. */
const CANCELADO = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

function codigoDe(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  return typeof error.code === 'string' ? error.code : undefined
}

export interface Sesion {
  observar: ProveedorSesion['observar']
  /** Abre el inicio de sesión de Google; `false` si el usuario lo cerró sin entrar. */
  entrar: () => Promise<boolean>
  salir: () => Promise<void>
}

/**
 * Entrar y salir con Google (S8, R5). Primero la ventana emergente; si el navegador no la deja abrir (PWA
 * instalada, bloqueador), la redirección, que vuelve a la app con la sesión ya iniciada.
 */
export function crearSesion(proveedor: ProveedorSesion): Sesion {
  return {
    observar: proveedor.observar,
    async entrar() {
      try {
        await proveedor.entrarConVentana()
        return true
      } catch (error) {
        const codigo = codigoDe(error)
        if (codigo && CANCELADO.has(codigo)) return false
        if (!codigo || !VENTANA_NO_DISPONIBLE.has(codigo)) throw error
      }
      await proveedor.entrarConRedireccion()
      return true
    },
    salir: proveedor.salir,
  }
}
