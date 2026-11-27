import { useTranslation } from 'react-i18next'
import { hashDeJuego, hashDeLeccion } from '../../app/rutas.ts'
import type { Puntuacion } from '../../evaluacion/puntuacion.ts'
import { PESOS_INSTRUMENTO, UMBRALES_ESTRELLAS } from '../../evaluacion/reglas.ts'
import { ORDEN_RECUENTO } from '../../juego/categoria.ts'
import { BarraProgreso, EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { Icono } from '../../ui/Icono.tsx'
import { EnlaceCalibrar, IconoCategoria } from './Comunes.tsx'
import type { FinalActuacion } from './useActuacion.ts'
import type { DatosEjercicio } from './useEjercicio.ts'

const PORCENTAJE = 100
const TAMANO_ESTRELLA_RESULTADO = 44
/** Diferencia entre notas y ritmo a partir de la que se señala la parte más floja. */
const DIFERENCIA_PARA_CONSEJO = 10
const ESTRELLA = '★'
/** Sin calibración, las notas son toda la puntuación (R-CAL-4). */
const PESO_TOTAL = 1
const TAMANO_MARCA = 16
const TRAZO_MARCA = 2.6

/** Frase de valoración: según las estrellas y, si el ritmo puntuó, la parte más floja. */
function useFraseValoracion(puntuacion: Puntuacion): string {
  const { t } = useTranslation()
  const frase = t(`resultado.valoracion.${puntuacion.estrellas}`)
  if (!puntuacion.ritmoPuntuado || puntuacion.estrellas === UMBRALES_ESTRELLAS.length) return frase
  if (puntuacion.notas - puntuacion.ritmo >= DIFERENCIA_PARA_CONSEJO) return `${frase} ${t('resultado.afinarRitmo')}`
  if (puntuacion.ritmo - puntuacion.notas >= DIFERENCIA_PARA_CONSEJO) return `${frase} ${t('resultado.afinarNotas')}`
  return frase
}

function Parte({ nombre, peso, valor }: { nombre: string; peso: number; valor: number }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-cuerpo">
        <span>
          <strong>{nombre}</strong> <span className="text-texto-suave">· {t('resultado.peso', { peso: Math.round(peso * PORCENTAJE) })}</span>
        </span>
        <span className="font-semibold tabular-nums">{valor}</span>
      </div>
      <BarraProgreso porcentaje={valor} etiqueta={nombre} />
    </div>
  )
}

/** Desglose por partes con su peso (R-PUNT-3); sin calibración el ritmo no puntúa y su peso pasa a las notas (R-CAL-4). */
function Desglose({ final }: { final: FinalActuacion }) {
  const { t } = useTranslation()
  const { puntuacion, cuentas } = final
  return (
    <Tarjeta className="mt-6 flex flex-col gap-3.5 px-4.5 py-4">
      {puntuacion.ritmoPuntuado ? (
        <>
          <Parte nombre={t('resultado.notas')} peso={PESOS_INSTRUMENTO.notas} valor={puntuacion.notas} />
          <Parte nombre={t('resultado.ritmo')} peso={PESOS_INSTRUMENTO.ritmo} valor={puntuacion.ritmo} />
        </>
      ) : (
        <>
          <Parte nombre={t('resultado.notas')} peso={PESO_TOTAL} valor={puntuacion.notas} />
          <p className="m-0 flex flex-wrap items-center gap-x-2 text-secundario text-aviso">
            {t('resultado.ritmoSinCalibrar')}
            <EnlaceCalibrar />
          </p>
        </>
      )}
      <ul aria-label={t('resultado.recuento')} className="m-0 grid list-none grid-cols-2 gap-2 border-t border-borde p-0 pt-3 text-secundario">
        {ORDEN_RECUENTO.filter((categoria) => cuentas[categoria] > 0).map((categoria) => (
          <li key={categoria} className="flex items-center gap-1.5">
            <IconoCategoria categoria={categoria} />
            {t(`resultado.cuenta.${categoria}`, { count: cuentas[categoria] })}
          </li>
        ))}
      </ul>
    </Tarjeta>
  )
}

/** Objetivo del ejercicio y, si este intento la supera, la lección (R-PROG-1). */
function Objetivo({ final, objetivo, conseguido }: { final: FinalActuacion; objetivo: number; conseguido: boolean }) {
  const { t } = useTranslation()
  const estrellas = ESTRELLA.repeat(objetivo)
  return (
    <div role="status" className="mt-4 flex flex-col gap-1.5 text-secundario font-semibold">
      {conseguido ? (
        <p className="m-0 flex items-center gap-2 text-correcto">
          <Icono nombre="marca" tamano={TAMANO_MARCA} trazo={TRAZO_MARCA} />
          {t('resultado.objetivoConseguido', { estrellas })}
        </p>
      ) : (
        <p className="m-0 text-texto-suave">{t('resultado.objetivoPendiente', { estrellas })}</p>
      )}
      {(final.guardado?.leccionesSuperadas.length ?? 0) > 0 && (
        <p className="m-0 flex items-center gap-2 text-correcto">
          <Icono nombre="marca" tamano={TAMANO_MARCA} trazo={TRAZO_MARCA} />
          {t('resultado.leccionSuperada')}
        </p>
      )}
      {!final.guardado && <p className="m-0 text-aviso">{t('resultado.sinGuardar')}</p>}
    </div>
  )
}

/** Botones: si se llegó al objetivo, seguir; si no, repetir (maqueta `Resultado`). */
function Acciones({ datos, conseguido, alRepetir }: { datos: DatosEjercicio; conseguido: boolean; alRepetir: () => void }) {
  const { t } = useTranslation()
  const repetir = (
    <Boton variante={conseguido ? 'secundario' : 'principal'} onClick={alRepetir}>
      {t('juego.repetir')}
    </Boton>
  )
  const seguir = (
    <Boton asChild variante={conseguido ? 'principal' : 'secundario'}>
      {conseguido && datos.siguiente ? (
        <a href={hashDeJuego(datos.siguiente, true)}>{t('resultado.siguiente', { numero: datos.numero + 1 })}</a>
      ) : (
        <a href={hashDeLeccion(datos.leccion)}>{t('juego.volverLeccion')}</a>
      )}
    </Boton>
  )
  const [primero, segundo] = conseguido ? [seguir, repetir] : [repetir, seguir]
  return (
    <div className="mt-auto flex flex-col gap-2.5 pt-8">
      {primero}
      {segundo}
    </div>
  )
}

/** P8 · Resultado de la actuación (maqueta `Resultado`): estrellas, puntuación, desglose, recuento y objetivo. */
export function Resultado({ datos, final, alRepetir }: { datos: DatosEjercicio; final: FinalActuacion; alRepetir: () => void }) {
  const { t } = useTranslation()
  const { puntuacion } = final
  const valoracion = useFraseValoracion(puntuacion)
  const umbral = UMBRALES_ESTRELLAS[puntuacion.estrellas]
  // Guardado, manda lo que calculó el guardado (R-PROG-2); si no se pudo guardar, el objetivo de la lección.
  const objetivo = final.guardado?.objetivo ?? datos.objetivo
  const conseguido = final.guardado?.objetivoConseguido ?? puntuacion.estrellas >= objetivo

  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-margen-movil pt-5 pb-7">
      <div className="flex h-tactil items-center justify-between">
        <EtiquetaSeccion>{t('resultado.titulo', { numero: datos.numero })}</EtiquetaSeccion>
        <a href={hashDeLeccion(datos.leccion)} aria-label={t('juego.volverLeccion')} className={unirClases('-mr-2.5 flex size-tactil items-center justify-center text-texto', FOCO)}>
          <Icono nombre="cerrar" tamano={20} trazo={1.8} />
        </a>
      </div>

      <div className="mt-5 flex flex-col items-center gap-2.5 text-center">
        <Estrellas conseguidas={puntuacion.estrellas} tamano={TAMANO_ESTRELLA_RESULTADO} etiqueta={etiquetaEstrellas(t)} />
        <h1 className="m-0 font-titulos text-puntuacion font-medium tabular-nums">
          <span className="sr-only">{t('resultado.puntuacion')} </span>
          {puntuacion.total}
        </h1>
        <span className="text-cuerpo text-texto-suave">
          {umbral === undefined ? t('resultado.de100') : t('resultado.de100Siguiente', { estrellas: ESTRELLA.repeat(puntuacion.estrellas + 1), umbral })}
        </span>
        <p className="mt-1.5 mb-0 font-titulos text-cita italic">{valoracion}</p>
      </div>

      <Desglose final={final} />
      <Objetivo final={final} objetivo={objetivo} conseguido={conseguido} />
      <Acciones datos={datos} conseguido={conseguido} alRepetir={alRepetir} />
    </section>
  )
}
