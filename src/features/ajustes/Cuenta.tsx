import { useTranslation } from 'react-i18next'
import { Boton } from '../../ui/Boton.tsx'
import { Fila } from './Filas.tsx'
import { useSesion, type EstadoSesion } from './useSesion.ts'

/** Fases en las que la fila solo muestra un texto; las que aún no se pueden usar salen atenuadas. */
const SOLO_TEXTO = {
  sinConfigurar: { clave: 'ajustes.cuenta.sinConfigurar', atenuada: true },
  noDisponible: { clave: 'ajustes.cuenta.noDisponible', atenuada: true },
  cargando: { clave: 'ajustes.cuenta.cargando', atenuada: false },
} as const satisfies Partial<Record<EstadoSesion['fase'], { clave: string; atenuada: boolean }>>

/** Fila de la cuenta de Google en Ajustes (R5): entrar, ver con qué cuenta y salir. */
export function FilaCuenta() {
  const { t } = useTranslation()
  const { estado, ocupado, fallo, entrar, salir } = useSesion()

  const fila = (() => {
    switch (estado.fase) {
      case 'sinConfigurar':
      case 'noDisponible':
      case 'cargando':
        return (
          <Fila etiqueta={t('ajustes.cuenta.google')} apagada={SOLO_TEXTO[estado.fase].atenuada}>
            <span className="text-secundario">{t(SOLO_TEXTO[estado.fase].clave)}</span>
          </Fila>
        )
      case 'fuera':
        return (
          <Fila etiqueta={t('ajustes.cuenta.google')}>
            <Boton variante="secundario" disabled={ocupado} onClick={() => void entrar()}>
              {t('ajustes.cuenta.entrar')}
            </Boton>
          </Fila>
        )
      case 'dentro':
        return (
          <Fila etiqueta={estado.cuenta.correo ?? estado.cuenta.nombre ?? t('ajustes.cuenta.google')}>
            <Boton variante="texto" disabled={ocupado} onClick={() => void salir()}>
              {t('ajustes.cuenta.salir')}
            </Boton>
          </Fila>
        )
    }
  })()

  return (
    <>
      {fila}
      {fallo && (
        <p role="alert" className="m-0 px-4 py-2 text-secundario text-aviso">
          {t('ajustes.cuenta.fallo')}
        </p>
      )}
    </>
  )
}
