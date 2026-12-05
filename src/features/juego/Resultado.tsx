import { useTranslation } from 'react-i18next'
import { hashDeJuego } from '../../app/rutas.ts'
import { PORCENTAJE } from '../../comun/numeros.ts'
import type { Puntuacion } from '../../evaluacion/puntuacion.ts'
import { ESTRELLAS_MAXIMAS, PESOS_INSTRUMENTO, UMBRALES_ESTRELLAS } from '../../evaluacion/reglas.ts'
import { ORDEN_RECUENTO } from '../../juego/categoria.ts'
import { BarraProgreso, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { Icono } from '../../ui/Icono.tsx'
import { CabeceraCierre, claveDeSalida, EnlaceCalibrar, hashDeSalida, IconoCategoria } from './Comunes.tsx'
import type { FinalActuacion } from './useActuacion.ts'
import { esObra, type DatosEjercicio, type DatosJuego } from './useEjercicio.ts'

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
  if (!puntuacion.ritmoPuntuado || puntuacion.estrellas === ESTRELLAS_MAXIMAS) return frase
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

function AvisoSinGuardar({ final }: { final: FinalActuacion }) {
  const { t } = useTranslation()
  return final.guardado ? null : <p className="m-0 text-aviso">{t('resultado.sinGuardar')}</p>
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
      <AvisoSinGuardar final={final} />
    </div>
  )
}

/** Estrellas de la obra: las mejores guardadas o, si no se pudo guardar, las que tenía (una obra no tiene objetivo ni supera lecciones). */
function EstrellasObra({ final, mejores }: { final: FinalActuacion; mejores: number }) {
  const { t } = useTranslation()
  return (
    <div role="status" className="mt-4 flex flex-col gap-1.5 text-secundario font-semibold">
      <p className="m-0 text-texto-suave">{t('resultado.estrellasObra', { estrellas: ESTRELLA.repeat(mejores) || t('resultado.sinEstrellas') })}</p>
      <AvisoSinGuardar final={final} />
    </div>
  )
}

/** Botones: si se llegó al objetivo, seguir; si no, repetir (maqueta `Resultado`). En una obra, volver a ella es lo principal. */
function Acciones({ datos, conseguido, alRepetir }: { datos: DatosJuego; conseguido: boolean; alRepetir: () => void }) {
  const { t } = useTranslation()
  const repetir = (
    <Boton variante={conseguido ? 'secundario' : 'principal'} onClick={alRepetir}>
      {t('juego.repetir')}
    </Boton>
  )
  // Desde la prueba de nivel no hay «siguiente ejercicio» de la lección: se vuelve a la prueba.
  const siguiente = conseguido && !esObra(datos) && !datos.pruebaId && datos.siguiente ? { id: datos.siguiente, numero: datos.numero + 1 } : null
  const seguir = (
    <Boton asChild variante={conseguido ? 'principal' : 'secundario'}>
      {siguiente ? (
        <a href={hashDeJuego(siguiente.id, true)}>{t('resultado.siguiente', { numero: siguiente.numero })}</a>
      ) : (
        <a href={hashDeSalida(datos)}>{t(claveDeSalida(datos))}</a>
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

/** Guardado, manda lo que calculó el guardado (R-PROG-2); si no se pudo guardar, el objetivo de la lección. */
function objetivoDe(datos: DatosEjercicio, final: FinalActuacion): number {
  return final.guardado?.objetivo ?? datos.objetivo
}

/** P8 · Resultado de la actuación (maqueta `Resultado`): estrellas, puntuación, desglose, recuento y objetivo. */
export function Resultado({ datos, final, alRepetir }: { datos: DatosJuego; final: FinalActuacion; alRepetir: () => void }) {
  const { t } = useTranslation()
  const { puntuacion } = final
  const valoracion = useFraseValoracion(puntuacion)
  const umbral = UMBRALES_ESTRELLAS[puntuacion.estrellas]
  const ejercicio = esObra(datos) ? null : datos
  const objetivo = ejercicio ? objetivoDe(ejercicio, final) : 0
  const conseguido = ejercicio ? (final.guardado?.objetivoConseguido ?? puntuacion.estrellas >= objetivo) : true

  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-margen-movil pt-5 pb-7">
      <CabeceraCierre etiqueta={esObra(datos) ? datos.titulo : t('resultado.titulo', { numero: datos.numero })} datos={datos} />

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
      {esObra(datos) ? (
        <EstrellasObra final={final} mejores={final.guardado?.mejoresEstrellas ?? datos.estrellas} />
      ) : (
        <Objetivo final={final} objetivo={objetivo} conseguido={conseguido} />
      )}
      <Acciones datos={datos} conseguido={conseguido} alRepetir={alRepetir} />
    </section>
  )
}
