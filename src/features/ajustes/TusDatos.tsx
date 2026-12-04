import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useBase } from '../../data/BaseContexto.tsx'
import type { DescargarArchivo } from '../../comun/descarga.ts'
import { exportarProgreso } from '../../data/exportar.ts'
import {
  importar,
  leerImportacion,
  MIB_MAXIMOS_IMPORTACION,
  TAMANO_MAXIMO_IMPORTACION,
  type CodigoErrorFusion,
  type CodigoErrorImportacion,
  type DatosImportacion,
  type ResumenImportacion,
} from '../../data/importar.ts'
import { usePedirSincronizacion } from '../../sync/usePedirSincronizacion.ts'
import { Boton } from '../../ui/Boton.tsx'
import { Aviso, Fila, Seccion } from './Filas.tsx'

interface TusDatosProps {
  /** Reloj y descarga inyectables para los tests. */
  ahora?: () => Date
  descargar?: DescargarArchivo
}

/** Sección «Tus datos» de Ajustes (V3-D3): exportar e importar tu progreso. */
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
      <FilaImportar ahora={ahora} />
    </Seccion>
  )
}

type EstadoImportacion =
  | { fase: 'inicio' }
  | { fase: 'leyendo' }
  | { fase: 'confirmar'; datos: DatosImportacion; resumen: ResumenImportacion }
  | { fase: 'importando' }
  | { fase: 'hecho'; nuevos: number }
  | { fase: 'error'; codigo: CodigoErrorImportacion | CodigoErrorFusion | 'fallo'; descartados?: number }

/**
 * Fila «Importar un archivo» (V3.11): elige el archivo, comprueba el tope (V3-D20) antes de leerlo, enseña el resumen
 * y pide confirmar dentro de la fila (V3-D19, V3-D23). Nunca registra ni enseña el contenido del archivo.
 */
function FilaImportar({ ahora }: { ahora: () => Date }) {
  const { t, i18n } = useTranslation()
  const base = useBase()
  const pedirSincronizacion = usePedirSincronizacion()
  const [estado, setEstado] = useState<EstadoImportacion>({ fase: 'inicio' })
  const entrada = useRef<HTMLInputElement>(null)
  // Igual que al exportar: dos clics en «Importar» antes de repintar lanzarían dos importaciones.
  const importando = useRef(false)
  const ocupado = estado.fase === 'leyendo' || estado.fase === 'importando'

  const elegir = (evento: ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0]
    // Vaciar la entrada deja volver a elegir el mismo archivo.
    evento.target.value = ''
    if (!archivo) return
    if (archivo.size > TAMANO_MAXIMO_IMPORTACION) {
      setEstado({ fase: 'error', codigo: 'demasiadoGrande' })
      return
    }
    setEstado({ fase: 'leyendo' })
    archivo
      .text()
      .then((texto) => {
        const lectura = leerImportacion(texto, ahora())
        setEstado(
          lectura.ok
            ? { fase: 'confirmar', datos: lectura.datos, resumen: lectura.resumen }
            : { fase: 'error', codigo: lectura.codigo, descartados: lectura.descartados },
        )
      })
      .catch(() => {
        console.error('No se ha podido leer el archivo de importación')
        setEstado({ fase: 'error', codigo: 'fallo' })
      })
  }

  const confirmar = (datos: DatosImportacion) => {
    if (importando.current) return
    importando.current = true
    setEstado({ fase: 'importando' })
    importar(base, datos, ahora())
      .then((resultado) => {
        if (!resultado.ok) {
          setEstado({ fase: 'error', codigo: resultado.codigo })
          return
        }
        setEstado({ fase: 'hecho', nuevos: resultado.intentosNuevos })
        // Solo se sube lo de M6: intentos, detalles, calibraciones y puntos débiles ajenos no piden sincronizar.
        if (resultado.sincronizables) pedirSincronizacion()
      })
      .catch(() => {
        // Sin el error: puede arrastrar datos del archivo.
        console.error('No se ha podido importar el progreso')
        setEstado({ fase: 'error', codigo: 'fallo' })
      })
      .finally(() => {
        importando.current = false
      })
  }

  return (
    <>
      <Fila etiqueta={t('ajustes.datos.importar')}>
        <Boton variante="texto" disabled={ocupado} onClick={() => entrada.current?.click()}>
          {t('ajustes.datos.elegirArchivo')}
        </Boton>
        <input ref={entrada} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-hidden="true" onChange={elegir} />
      </Fila>
      {estado.fase === 'confirmar' && (
        <div className="flex flex-col gap-2 px-4 py-2">
          <p className="m-0 text-cuerpo">
            {t('ajustes.datos.resumen', {
              fecha: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(new Date(estado.resumen.exportado)),
              lecciones: estado.resumen.leccionesSuperadas,
              elementos: estado.resumen.elementos,
              dias: estado.resumen.dias,
              intentos: estado.resumen.intentos,
            })}
          </p>
          {estado.resumen.descartados > 0 && (
            <p className="m-0 text-secundario text-texto-suave">{t('ajustes.datos.descartados', { count: estado.resumen.descartados })}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Boton onClick={() => confirmar(estado.datos)}>{t('ajustes.datos.confirmarImportar')}</Boton>
            <Boton variante="texto" onClick={() => setEstado({ fase: 'inicio' })}>
              {t('ajustes.datos.cancelar')}
            </Boton>
          </div>
        </div>
      )}
      {estado.fase === 'hecho' && (
        <p role="status" className="m-0 px-4 py-2 text-secundario">
          {t('ajustes.datos.importado', { count: estado.nuevos })}
        </p>
      )}
      {estado.fase === 'error' && (
        <Aviso enFila>
          {estado.codigo === 'vacio' && estado.descartados
            ? t('ajustes.datos.errorAlImportar.vacioConDescartados', { count: estado.descartados })
            : t(`ajustes.datos.errorAlImportar.${estado.codigo}`, { mib: MIB_MAXIMOS_IMPORTACION })}
        </Aviso>
      )}
    </>
  )
}
