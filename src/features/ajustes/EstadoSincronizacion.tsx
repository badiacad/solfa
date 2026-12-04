import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { useBase } from '../../data/BaseContexto.tsx'
import { CLAVE_ESTADO_SINCRONIZACION, type EstadoSincronizacion } from '../../data/esquema.ts'
import { IDIOMA_POR_DEFECTO } from '../../i18n/idiomas.ts'
import { useSincronizacion } from '../../sync/SincronizacionContexto.tsx'
import { unirClases } from '../../ui/clases.ts'
import { Fila } from './Filas.tsx'
import { textoEstadoSincronizacion } from './textoEstadoSincronizacion.ts'

/** La fila `sincronizacion` de la base, al día; `undefined` mientras se lee o si la lectura falla, y `null` si no existe. */
function useFilaSincronizacion(): EstadoSincronizacion | null | undefined {
  const base = useBase()
  return useLiveQuery(
    () => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION).then((fila) => fila ?? null, () => undefined),
    [base],
  )
}

/** Fila «Copias y sincronización» de Ajustes: en una frase, si el progreso está en la nube y, si no, por qué (V3-D15). */
export function FilaEstadoSincronizacion() {
  const { t, i18n } = useTranslation()
  const { estado, sincronizacion } = useSincronizacion()
  const fila = useFilaSincronizacion()
  const mostrado = fila === undefined ? undefined : textoEstadoSincronizacion(estado, sincronizacion, fila, new Date(), i18n.resolvedLanguage ?? IDIOMA_POR_DEFECTO)

  const frase = mostrado && t(mostrado.clave, mostrado.valores ?? {})

  return (
    <Fila etiqueta={t('ajustes.sincronizacion')}>
      {mostrado && (
        <span role={mostrado.aviso ? 'status' : undefined} className={unirClases('text-secundario', mostrado.aviso && 'text-aviso')}>
          {frase}
        </span>
      )}
    </Fila>
  )
}
