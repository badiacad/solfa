import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Partitura } from '../../notation/Partitura.tsx'
import type { ControlSonido, EstadoSonido, PreferenciasSonido } from '../../notation/sonido.ts'
import { Tarjeta } from '../../ui/Bloques.tsx'
import { ERROR_LECTURA, useArchivoObra } from './useArchivoObra.ts'

interface PartituraObraProps {
  archivoId: string | undefined
  sonido?: PreferenciasSonido
  /** Estado del sonido; `undefined` si la partitura no está (falta o ha fallado): entonces no se puede escuchar. */
  alCambiarSonido?: (estado: EstadoSonido | undefined) => void
  /** Control del sonido de la partitura, en cuanto alphaTab está creado. */
  alListo?: (control: ControlSonido) => void
}

/** Partitura de una obra con sus estados: silueta mientras se lee y se dibuja, y aviso si falta el archivo o alphaTab falla. */
export function PartituraObra({ archivoId, sonido, alCambiarSonido, alListo }: PartituraObraProps) {
  const { t } = useTranslation()
  const archivo = useArchivoObra(archivoId)
  const [dibujada, setDibujada] = useState(false)
  const [fallida, setFallida] = useState(false)
  const aviso = archivo === null ? t('repertorio.partitura.falta') : fallida || archivo === ERROR_LECTURA ? t('repertorio.partitura.error') : undefined
  const hayAviso = aviso !== undefined
  useEffect(() => {
    if (hayAviso) alCambiarSonido?.(undefined)
  }, [hayAviso, alCambiarSonido])

  return (
    <Tarjeta className="overflow-x-auto p-4" aria-label={t('repertorio.partitura.titulo')} role="region">
      {aviso ? (
        <p role="status" className="m-0 text-secundario text-texto-suave">
          {aviso}
        </p>
      ) : (
        <>
          {!dibujada && (
            <div role="status" aria-busy="true" className="h-48 rounded-tarjeta bg-borde">
              <span className="sr-only">{t('repertorio.partitura.cargando')}</span>
            </div>
          )}
          {archivo && archivo !== ERROR_LECTURA && (
            <Partitura
              alListo={alListo}
              musicXml={archivo}
              sonido={sonido}
              alCambiarSonido={alCambiarSonido}
              alDibujar={() => setDibujada(true)}
              alFallar={() => setFallida(true)}
            />
          )}
        </>
      )}
    </Tarjeta>
  )
}
