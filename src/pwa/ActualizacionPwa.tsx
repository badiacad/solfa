import { useRegisterSW } from 'virtual:pwa-register/react'
import { AvisoActualizacion } from './AvisoActualizacion.tsx'

/** Registra el service worker y muestra el aviso cuando hay una versión nueva esperando. */
export function ActualizacionPwa() {
  const {
    needRefresh: [hayVersionNueva, setHayVersionNueva],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <AvisoActualizacion
      visible={hayVersionNueva}
      alActualizar={() => void updateServiceWorker()}
      alCerrar={() => setHayVersionNueva(false)}
    />
  )
}
