/** Descarga un archivo; se inyecta en los tests (V3-D18). */
export type DescargarArchivo = (nombre: string, contenido: string) => void

const TIPO_ARCHIVO = 'application/json'
/** Margen para que el navegador empiece la descarga antes de soltar la URL del blob. */
export const RETRASO_REVOCAR_URL_MS = 5000

/** Descarga con un `Blob` y un enlace `download`, sin servidor ni permisos. */
export const descargarEnNavegador: DescargarArchivo = (nombre, contenido) => {
  const url = URL.createObjectURL(new Blob([contenido], { type: TIPO_ARCHIVO }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), RETRASO_REVOCAR_URL_MS)
}
