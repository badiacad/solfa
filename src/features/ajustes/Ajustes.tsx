import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  GRADO_ACTUAL,
  INSTRUMENTO_ACTUAL,
  INSTRUMENTOS_DISPONIBLES,
  ITINERARIO_ACTUAL,
  ITINERARIOS_DISPONIBLES,
} from '../../contenido/catalogoActual.ts'
import {
  guardarAjustes,
  IDIOMAS_AJUSTE,
  INSTRUMENTOS_AJUSTE,
  ITINERARIOS,
  OBJETIVOS_DIARIOS_MIN,
  TEMAS,
  type Ajustes as ValoresAjustes,
} from '../../data/ajustes.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { useAjustes } from '../../data/useAjustes.ts'
import { usePedirSincronizacion } from '../../sync/usePedirSincronizacion.ts'
import { Boton } from '../../ui/Boton.tsx'
import { hashDe } from '../../app/rutas.ts'
import { FilaCuenta } from './Cuenta.tsx'
import { FilaEstadoSincronizacion } from './EstadoSincronizacion.tsx'
import { Aviso, Fila, FilaSelector, Seccion } from './Filas.tsx'
import { TusDatos } from './TusDatos.tsx'

/** Repositorio público con el código de Solfa (GPL: quien recibe la app puede conseguirlo). */
const URL_CODIGO_FUENTE = 'https://github.com/badiacad/solfa'

/** Lo guardado, si aún se puede elegir; si no (escrito a mano o de otra versión), lo que usa la app. */
function elegible<V>(guardado: V | undefined, disponibles: readonly V[], actual: V): V {
  return guardado !== undefined && disponibles.includes(guardado) ? guardado : actual
}

/** P14 · Ajustes en mínimo (maqueta `Ajustes`): lo que el primer slice puede cambiar, guardado al momento. */
export function Ajustes() {
  const { t } = useTranslation()
  const base = useBase()
  const pedirSincronizacion = usePedirSincronizacion()
  const ajustes = useAjustes()
  const [errorAlGuardar, setErrorAlGuardar] = useState(false)
  if (ajustes === undefined) return null

  // El idioma y el tema se aplican desde lo guardado (App: useIdiomaGuardado, useTemaGuardado):
  // si el guardado falla, la app no cambia y se avisa.
  const guardar = (cambios: Partial<ValoresAjustes>) => {
    setErrorAlGuardar(false)
    guardarAjustes(base, cambios).then(
      (hubo) => {
        if (hubo) pedirSincronizacion()
      },
      (error: unknown) => {
        console.error('No se han podido guardar los ajustes', error)
        setErrorAlGuardar(true)
      },
    )
  }

  return (
    <section className="flex max-w-xl flex-col gap-5">
      <h1 className="m-0 font-titulos text-titulo1 font-medium">{t('ajustes.titulo')}</h1>
      {errorAlGuardar && (
        <Aviso>{t('primerUso.errorAlGuardar')}</Aviso>
      )}

      <Seccion titulo={t('ajustes.aprendizaje')}>
        <FilaSelector
          etiqueta={t('primerUso.instrumento.etiqueta')}
          forma="pastillas"
          valor={elegible(ajustes.instrumento, INSTRUMENTOS_DISPONIBLES, INSTRUMENTO_ACTUAL)}
          alCambiar={(instrumento) => guardar({ instrumento })}
          opciones={INSTRUMENTOS_AJUSTE.map((instrumento) => ({
            valor: instrumento,
            etiqueta: t(`primerUso.instrumento.nombres.${instrumento}`),
            desactivada: !INSTRUMENTOS_DISPONIBLES.includes(instrumento),
          }))}
        />
        <FilaSelector
          etiqueta={t('primerUso.itinerario.etiqueta')}
          forma="pastillas"
          valor={elegible(ajustes.itinerario, ITINERARIOS_DISPONIBLES, ITINERARIO_ACTUAL)}
          alCambiar={(itinerario) => guardar({ itinerario })}
          opciones={ITINERARIOS.map((itinerario) => ({
            valor: itinerario,
            etiqueta: t(`primerUso.itinerario.${itinerario}.nombre`),
            desactivada: !ITINERARIOS_DISPONIBLES.includes(itinerario),
          }))}
        />
        <p className="m-0 px-4 py-2 text-secundario text-texto-suave">{t('ajustes.apagadosLlegaran')}</p>
        <FilaSelector
          etiqueta={t('primerUso.objetivo.etiqueta')}
          forma="pastillas"
          valor={String(ajustes.objetivoDiario)}
          alCambiar={(texto) => {
            const objetivo = OBJETIVOS_DIARIOS_MIN.find((minutos) => String(minutos) === texto)
            if (objetivo !== undefined) guardar({ objetivoDiario: objetivo })
          }}
          opciones={OBJETIVOS_DIARIOS_MIN.map((minutos) => ({
            valor: String(minutos),
            etiqueta: t('primerUso.objetivo.minutos', { minutos }),
          }))}
        />
      </Seccion>

      <Seccion titulo={t('ajustes.app')}>
        <FilaSelector
          etiqueta={t('primerUso.idioma.etiqueta')}
          valor={ajustes.idioma ?? 'es'}
          alCambiar={(idioma) => guardar({ idioma })}
          opciones={IDIOMAS_AJUSTE.map((idioma) => ({ valor: idioma, etiqueta: t(`primerUso.idioma.nombres.${idioma}`) }))}
        />
        <FilaSelector
          etiqueta={t('ajustes.tema.etiqueta')}
          valor={ajustes.tema}
          alCambiar={(tema) => guardar({ tema })}
          opciones={TEMAS.map((tema) => ({ valor: tema, etiqueta: t(`ajustes.tema.${tema}`) }))}
        />
      </Seccion>

      <Seccion titulo={t('ajustes.audio')}>
        <Fila etiqueta={t('ajustes.calibracion')}>
          <Boton variante="texto" asChild>
            <a href={hashDe('calibracion')}>{t('ajustes.calibrar')}</a>
          </Boton>
        </Fila>
      </Seccion>

      <Seccion titulo={t('ajustes.contenido')}>
        <Fila etiqueta={`${t(`primerUso.instrumento.nombres.${INSTRUMENTO_ACTUAL}`)} · ${t('temario.grado', { numero: GRADO_ACTUAL })}`}>
          <span className="text-secundario text-texto-suave">{t('ajustes.incluido')}</span>
        </Fila>
        <FilaEstadoSincronizacion />
      </Seccion>

      <Seccion titulo={t('ajustes.cuenta.titulo')}>
        <FilaCuenta />
      </Seccion>

      <TusDatos />

      <Seccion titulo={t('ajustes.acercaDe.titulo')}>
        <Fila etiqueta={t('ajustes.acercaDe.licencia')}>
          <span className="text-secundario">{t('ajustes.acercaDe.licenciaNombre')}</span>
        </Fila>
        <Fila etiqueta={t('ajustes.acercaDe.codigo')}>
          <Boton variante="texto" asChild>
            <a href={URL_CODIGO_FUENTE} target="_blank" rel="noopener noreferrer">
              {t('ajustes.acercaDe.verCodigo')}
            </a>
          </Boton>
        </Fila>
        <p className="m-0 px-4 py-2 text-secundario text-texto-suave">{t('ajustes.acercaDe.nota')}</p>
        <p className="m-0 px-4 py-2 text-secundario text-texto-suave">{t('ajustes.acercaDe.creditos')}</p>
      </Seccion>

      <p className="m-0 text-center text-secundario text-texto-suave">{t('ajustes.pie')}</p>
    </section>
  )
}
