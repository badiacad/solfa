import type { FirebaseApp } from 'firebase/app'
import type { Auth, User } from 'firebase/auth'
import type { ConfiguracionFirebase } from './configuracion.ts'
import type { ProveedorSesion, UsuarioSesion } from './sesion.ts'

/**
 * Firebase Auth solo se inicializa una vez por página. La configuración sale del `.env` del build, así que la
 * primera llamada es la que cuenta: las siguientes devuelven el mismo proveedor.
 */
let proveedor: Promise<ProveedorSesion> | undefined

/**
 * Firebase Auth real. Se importa de forma diferida: el SDK se descarga al arrancar la app, y solo si hay configuración.
 * La sesión la guarda Firebase en IndexedDB; la app no toca tokens.
 */
export function proveedorFirebase(configuracion: ConfiguracionFirebase): Promise<ProveedorSesion> {
  proveedor ??= crear(configuracion).catch((error: unknown) => {
    proveedor = undefined // un fallo de red al descargar el SDK no deja la cuenta rota hasta recargar
    throw error
  })
  return proveedor
}

/** Solo para los tests: olvida el proveedor creado. */
export function olvidarProveedorFirebase() {
  proveedor = undefined
}

/** La app de Firebase de la página, compartida por Auth y Firestore. Importación diferida. */
export async function appFirebase(configuracion: ConfiguracionFirebase): Promise<FirebaseApp> {
  const { getApps, initializeApp, setLogLevel } = await import('firebase/app')
  const existente = getApps()[0]
  if (existente) return existente
  setLogLevel('error') // los avisos del SDK no hacen falta en la consola
  return initializeApp(configuracion)
}

async function crear(configuracion: ConfiguracionFirebase): Promise<ProveedorSesion> {
  const [app, auth] = await Promise.all([appFirebase(configuracion), import('firebase/auth')])
  let instancia: Auth
  try {
    instancia = auth.initializeAuth(app, {
      persistence: [auth.indexedDBLocalPersistence, auth.browserLocalPersistence],
      popupRedirectResolver: auth.browserPopupRedirectResolver,
    })
  } catch (error) {
    // Al recargar el módulo en desarrollo, Auth ya existe en la app: se reutiliza.
    if ((error as { code?: unknown } | null)?.code !== 'auth/already-initialized') throw error
    instancia = auth.getAuth(app)
  }
  const google = new auth.GoogleAuthProvider()
  // Si se vuelve de una redirección fallida, el error llega aquí (una vez por página); si salió bien, la cuenta
  // llega por `onAuthStateChanged`.
  const resultadoRedireccion = auth.getRedirectResult(instancia).then(() => undefined)
  // Manejada aquí también: si nadie llega a observar, el error (que puede llevar el correo) no sale a la consola.
  resultadoRedireccion.catch(() => {})
  const usuarioDe = (usuario: User | null): UsuarioSesion | null =>
    usuario ? { uid: usuario.uid, cuenta: { nombre: usuario.displayName, correo: usuario.email } } : null

  return {
    observar: (alCambiar, alFallar) => {
      resultadoRedireccion.catch(alFallar)
      return auth.onAuthStateChanged(instancia, (usuario) => alCambiar(usuarioDe(usuario)), alFallar)
    },
    entrarConVentana: async () => {
      await auth.signInWithPopup(instancia, google)
    },
    entrarConRedireccion: () => auth.signInWithRedirect(instancia, google),
    salir: () => auth.signOut(instancia),
  }
}
