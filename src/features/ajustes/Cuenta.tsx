import { useTranslation } from 'react-i18next'
import { Boton } from '../../ui/Boton.tsx'
import { Fila } from './Filas.tsx'
import { useSesion } from './useSesion.ts'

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
          <Fila etiqueta={t('ajustes.cuenta.google')} apagada={estado.fase !== 'cargando'}>
            <span className="text-secundario">{t(`ajustes.cuenta.${estado.fase}`)}</span>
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
