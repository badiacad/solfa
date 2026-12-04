/** Lo que la app sabe de la cuenta: solo lo que se enseña en pantalla (R5: aún no se sincroniza nada). */
export interface Cuenta {
  nombre: string | null
  correo: string | null
}

/** Quien tiene la sesión abierta: la cuenta que se enseña y el `uid` para sincronizar (nunca se registra, se guarda ni se muestra). */
export interface UsuarioSesion {
  uid: string
  cuenta: Cuenta
}

/** Las piezas de Firebase Auth que usa la sesión; se inyectan para probarla sin red. */
export interface ProveedorSesion {
  observar: (alCambiar: (usuario: UsuarioSesion | null) => void, alFallar: (error: unknown) => void) => () => void
  entrarConVentana: () => Promise<void>
  entrarConRedireccion: () => Promise<void>
  salir: () => Promise<void>
}

export interface Sesion {
  /** Único sitio por el que se sabe si hay sesión: también tras volver de la redirección. */
  observar: ProveedorSesion['observar']
  /** Abre el inicio de sesión de Google. Cerrar la ventana sin entrar no es un error. */
  entrar: () => Promise<void>
  salir: () => Promise<void>
}

/** Errores de Firebase con los que la ventana de Google no puede abrirse y se pasa a la redirección. */
const VENTANA_NO_DISPONIBLE = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'])
/** Errores que solo dicen que el usuario cerró la ventana. */
const CANCELADO = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

export function codigoDe(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  return typeof error.code === 'string' ? error.code : undefined
}

/** Mensaje al registrar un fallo de la sesión de Google. */
export const FALLO_SESION = 'Fallo en la sesión de Google'

/** Solo el código: el error de Firebase puede llevar el correo de la cuenta (`customData.email`). */
export function registrarFalloSesion(mensaje: string, error: unknown) {
  console.error(mensaje, codigoDe(error) ?? 'sin código')
}

const esDe = (codigos: ReadonlySet<string>, codigo: string | undefined) => codigo !== undefined && codigos.has(codigo)

/**
 * Entrar y salir con Google (S8, R5). Primero la ventana emergente; si el navegador no la deja abrir (PWA
 * instalada, bloqueador), la redirección: la página se va a Google y, al volver, `observar` da la cuenta.
 */
export function crearSesion(proveedor: ProveedorSesion): Sesion {
  return {
    observar: proveedor.observar,
    async entrar() {
      try {
        await proveedor.entrarConVentana()
        return
      } catch (error) {
        const codigo = codigoDe(error)
        if (esDe(CANCELADO, codigo)) return
        if (!esDe(VENTANA_NO_DISPONIBLE, codigo)) throw error
      }
      await proveedor.entrarConRedireccion()
    },
    salir: proveedor.salir,
  }
}
