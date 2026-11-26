import { useTranslation } from 'react-i18next'
import { Tarjeta } from '../ui/Bloques.tsx'
import { Boton } from '../ui/Boton.tsx'

export interface AvisoActualizacionProps {
  visible: boolean
  alActualizar: () => void
  alCerrar: () => void
}

/** Aviso de que hay una versión nueva de la app; el usuario decide cuándo actualizar (S9). */
export function AvisoActualizacion({ visible, alActualizar, alCerrar }: AvisoActualizacionProps) {
  const { t } = useTranslation()
  if (!visible) return null

  return (
    <div role="status" className="fixed inset-x-margen-movil bottom-margen-movil z-10 mx-auto max-w-md">
      <Tarjeta className="flex flex-col gap-3 p-4">
        <p className="m-0 text-cuerpo">{t('actualizacion.disponible')}</p>
        <div className="flex justify-end gap-2">
          <Boton variante="texto" onClick={alCerrar}>
            {t('actualizacion.despues')}
          </Boton>
          <Boton onClick={alActualizar}>{t('actualizacion.actualizar')}</Boton>
        </div>
      </Tarjeta>
    </div>
  )
}
