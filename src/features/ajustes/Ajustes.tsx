import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { GRADO_ACTUAL, INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { guardarAjustes, IDIOMAS_AJUSTE, OBJETIVOS_DIARIOS_MIN, TEMAS, type Ajustes as ValoresAjustes } from '../../data/ajustes.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { useAjustes } from '../../data/useAjustes.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Selector } from '../../ui/Selector.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { hashDe } from '../../app/rutas.ts'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="m-0">
        <EtiquetaSeccion>{titulo}</EtiquetaSeccion>
      </h2>
      <Tarjeta className="flex flex-col divide-y divide-borde">{children}</Tarjeta>
    </section>
  )
}

function Fila({ etiqueta, children, apagada = false }: { etiqueta: string; children: ReactNode; apagada?: boolean }) {
  return (
    <div className={`flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 ${apagada ? 'text-texto-inactivo' : ''}`}>
      <span className="text-cuerpo">{etiqueta}</span>
      {children}
    </div>
  )
}

/** P14 · Ajustes en mínimo (maqueta `Ajustes`): lo que el primer slice puede cambiar, guardado al momento. */
export function Ajustes() {
  const { t } = useTranslation()
  const base = useBase()
  const ajustes = useAjustes()
  const [errorAlGuardar, setErrorAlGuardar] = useState(false)
  if (ajustes === undefined) return null

  // El idioma y el tema se aplican desde lo guardado (App: useIdiomaGuardado, useTemaGuardado):
  // si el guardado falla, la app no cambia y se avisa.
  const guardar = (cambios: Partial<ValoresAjustes>) => {
    setErrorAlGuardar(false)
    guardarAjustes(base, cambios).catch((error: unknown) => {
      console.error('No se han podido guardar los ajustes', error)
      setErrorAlGuardar(true)
    })
  }

  return (
    <section className="flex max-w-xl flex-col gap-5">
      <h1 className="m-0 font-titulos text-titulo1 font-medium">{t('ajustes.titulo')}</h1>
      {errorAlGuardar && (
        <p role="alert" className="m-0 text-secundario text-aviso">
          {t('primerUso.errorAlGuardar')}
        </p>
      )}

      <Seccion titulo={t('ajustes.aprendizaje')}>
        <Fila etiqueta={t('primerUso.itinerario.etiqueta')}>
          <span className="text-secundario text-texto-suave">
            {ajustes.itinerario ? t(`primerUso.itinerario.${ajustes.itinerario}.nombre`) : ''}
          </span>
        </Fila>
        <Fila etiqueta={t('primerUso.objetivo.etiqueta')}>
          <Selector
            forma="pastillas"
            etiqueta={t('primerUso.objetivo.etiqueta')}
            valor={String(ajustes.objetivoDiario)}
            alCambiar={(texto) => {
              const objetivo = OBJETIVOS_DIARIOS_MIN.find((minutos) => String(minutos) === texto)
              if (objetivo !== undefined) guardar({ objetivoDiario: objetivo })
            }}
            opciones={OBJETIVOS_DIARIOS_MIN.map((minutos) => ({ valor: String(minutos), etiqueta: t('primerUso.objetivo.minutos', { minutos }) }))}
          />
        </Fila>
      </Seccion>

      <Seccion titulo={t('ajustes.app')}>
        <Fila etiqueta={t('primerUso.idioma.etiqueta')}>
          <Selector
            etiqueta={t('primerUso.idioma.etiqueta')}
            valor={ajustes.idioma ?? 'es'}
            alCambiar={(idioma) => guardar({ idioma })}
            opciones={IDIOMAS_AJUSTE.map((idioma) => ({ valor: idioma, etiqueta: t(`primerUso.idioma.nombres.${idioma}`) }))}
          />
        </Fila>
        <Fila etiqueta={t('ajustes.tema.etiqueta')}>
          <Selector
            etiqueta={t('ajustes.tema.etiqueta')}
            valor={ajustes.tema}
            alCambiar={(tema) => guardar({ tema })}
            opciones={TEMAS.map((tema) => ({ valor: tema, etiqueta: t(`ajustes.tema.${tema}`) }))}
          />
        </Fila>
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
        <Fila etiqueta={t('ajustes.sincronizacion')} apagada>
          <span className="text-secundario">{t('comun.llegaMasAdelante')}</span>
        </Fila>
      </Seccion>

      <p className="m-0 text-center text-secundario text-texto-suave">{t('ajustes.pie')}</p>
    </section>
  )
}
