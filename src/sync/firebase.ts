import type { ConfiguracionFirebase } from './configuracion.ts'
import type { Cuenta, ProveedorSesion } from './sesion.ts'

/** Firebase Auth solo se inicializa una vez por página (si no, `initializeAuth` falla al volver a la pantalla). */
let proveedor: Promise<ProveedorSesion> | undefined

/**
 * Firebase Auth real. Se importa de forma diferida: el SDK solo se descarga al abrir la pantalla que lo usa.
 * La sesión la guarda Firebase en IndexedDB; la app no toca tokens.
 */
export function proveedorFirebase(configuracion: ConfiguracionFirebase): Promise<ProveedorSesion> {
  proveedor ??= crear(configuracion).catch((error: unknown) => {
    proveedor = undefined // un fallo de red al descargar el SDK no deja la cuenta rota hasta recargar
    throw error
  })
  return proveedor
}

async function crear(configuracion: ConfiguracionFirebase): Promise<ProveedorSesion> {
  const [{ initializeApp }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')])
  const instancia = auth.initializeAuth(initializeApp(configuracion), {
    persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence],
    popupRedirectResolver: auth.browserPopupRedirectResolver,
  })
  const google = new auth.GoogleAuthProvider()
  const cuentaDe = (usuario: { displayName: string | null; email: string | null } | null): Cuenta | null =>
    usuario && { nombre: usuario.displayName, correo: usuario.email }

  return {
    observar: (alCambiar, alFallar) => {
      // Si se volvió de una redirección fallida, el error llega aquí; si salió bien, por `onAuthStateChanged`.
      auth.getRedirectResult(instancia).catch(alFallar)
      return auth.onAuthStateChanged(instancia, (usuario) => alCambiar(cuentaDe(usuario)), alFallar)
    },
    entrarConVentana: async () => {
      await auth.signInWithPopup(instancia, google)
    },
    entrarConRedireccion: () => auth.signInWithRedirect(instancia, google),
    salir: () => auth.signOut(instancia),
  }
}
