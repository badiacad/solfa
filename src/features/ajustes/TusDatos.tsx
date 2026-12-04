import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBase } from '../../data/BaseContexto.tsx'
import type { DescargarArchivo } from '../../comun/descarga.ts'
import { exportarProgreso } from '../../data/exportar.ts'
import { Boton } from '../../ui/Boton.tsx'
import { Aviso, Fila, Seccion } from './Filas.tsx'

interface TusDatosProps {
  /** Reloj y descarga inyectables para los tests. */
  ahora?: () => Date
  descargar?: DescargarArchivo
}

/** Sección «Tus datos» de Ajustes (V3-D3): exportar tu progreso; V3.11 añade aquí la fila de importar. */
export function TusDatos({ ahora = () => new Date(), descargar }: TusDatosProps) {
  const { t } = useTranslation()
  const base = useBase()
  const [exportando, setExportando] = useState(false)
  const [falloAlExportar, setFalloAlExportar] = useState(false)
  // Dos clics antes de repintar verían `exportando` aún en falso: la guarda es síncrona.
  const enCurso = useRef(false)

  const exportar = () => {
    if (enCurso.current) return
    enCurso.current = true
    setExportando(true)
    setFalloAlExportar(false)
    exportarProgreso(base, ahora(), descargar)
      .catch(() => {
        // Sin el error ni los datos: puede arrastrar contenido del usuario.
        console.error('No se ha podido exportar el progreso')
        setFalloAlExportar(true)
      })
      .finally(() => {
        enCurso.current = false
        setExportando(false)
      })
  }

  return (
    <Seccion titulo={t('ajustes.datos.titulo')}>
      <Fila etiqueta={t('ajustes.datos.exportar')}>
        <Boton variante="texto" disabled={exportando} onClick={exportar}>
          {t('ajustes.datos.descargar')}
        </Boton>
      </Fila>
      {falloAlExportar && <Aviso enFila>{t('ajustes.datos.errorAlExportar')}</Aviso>}
    </Seccion>
  )
}
