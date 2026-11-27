import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { PORCENTAJE } from '../../comun/numeros.ts'
import { GRADO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { LEYENDA } from '../../juego/categoria.ts'
import { BarraProgreso } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { Cabecera, Centrado, EnlaceCalibrar, IconoCategoria, type ModoJuego } from './Comunes.tsx'
import { Lienzo } from './Lienzo.tsx'
import { useActuacion, type FinalActuacion, type VistaActuacion } from './useActuacion.ts'
import type { DatosEjercicio } from './useEjercicio.ts'

/** Sin calibración (R-CAL-4) el ✓ no dice "a tiempo", solo "acierto": la leyenda lo explica así. */
function Leyenda({ ritmoPuntuado }: { ritmoPuntuado: boolean | null }) {
  const { t } = useTranslation()
  const categorias = ritmoPuntuado === false ? LEYENDA.map((categoria) => (categoria === 'aTiempo' ? 'acierto' : categoria)) : LEYENDA
  return (
    <ul aria-label={t('juego.leyenda')} className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-etiqueta text-texto-suave">
      {categorias.map((categoria) => (
        <li key={categoria} className="flex items-center gap-1">
          <IconoCategoria categoria={categoria} />
          {t(`juego.resultado.${categoria}`)}
        </li>
      ))}
    </ul>
  )
}

function Empezar({ vista, alEmpezar }: { vista: VistaActuacion; alEmpezar: () => void }) {
  const { t } = useTranslation()
  return (
    <Centrado>
      <p className="m-0 text-cuerpo text-texto-suave">{t('juego.antesActuacion')}</p>
      <p className="m-0 text-secundario text-texto-suave">{t('afinador.explicacion')}</p>
      {vista.fase === 'error' && vista.motivo && (
        <p role="alert" className="m-0 text-cuerpo font-semibold text-aviso">
          {t(`afinador.error.${vista.motivo}`)}
        </p>
      )}
      <Boton onClick={alEmpezar} disabled={vista.fase === 'pidiendo'}>
        {t(vista.fase === 'pidiendo' ? 'afinador.pidiendo' : 'juego.empezar')}
      </Boton>
    </Centrado>
  )
}

/** Sin calibración válida el ritmo no puntúa (R-CAL-4): se avisa y se ofrece calibrar. */
function AvisoCalibracion() {
  const { t } = useTranslation()
  return (
    // Abajo a la derecha: arriba taparía las notas de la 1.ª cuerda, la más usada en el grado 1.
    <p role="status" className="absolute right-4 bottom-2 m-0 flex items-center gap-2 rounded-boton bg-superficie px-3 py-1.5 text-secundario text-aviso shadow-sm">
      {t('juego.sinCalibrar')}
      <EnlaceCalibrar />
    </p>
  )
}

/** P7 · Vista de juego en modo actuación (maqueta `Juego-Actuacion`): la pista no se para y cada nota se puntúa. */
interface PropsActuacion {
  datos: DatosEjercicio
  alCambiarModo: (modo: ModoJuego) => void
  /** Con el intento ya guardado (o sin poder guardarlo): la vista de juego pasa a la pantalla de resultado (P8). */
  alTerminar: (final: FinalActuacion) => void
}

export function PartidaActuacion({ datos, alCambiarModo, alTerminar }: PropsActuacion) {
  const { t } = useTranslation()
  const { vista, empezar, leerPista } = useActuacion(datos.id, datos.lista, GRADO_ACTUAL)
  const final = vista.fase === 'terminado' ? vista.final : null
  useEffect(() => {
    if (final) alTerminar(final)
  }, [final, alTerminar])
  const ppm = datos.lista.tempo[0]?.ppm ?? 0
  const compases = Math.max(1, ...datos.lista.notas.map((nota) => nota.compas))

  return (
    <>
      <Cabecera datos={datos} modo="actuacion" alCambiarModo={alCambiarModo}>
        <span className="text-secundario text-texto-suave tabular-nums">{t('juego.tempoActuacion', { ppm })}</span>
      </Cabecera>

      <div className="relative min-h-0 flex-1 overflow-hidden px-4">
        <Lienzo lista={datos.lista} leer={leerPista} etiqueta={t('juego.pista')} actuacion />
        {vista.ritmoPuntuado === false && vista.fase === 'tocando' && <AvisoCalibracion />}
        {(vista.fase === 'inicio' || vista.fase === 'pidiendo' || vista.fase === 'error') && <Empezar vista={vista} alEmpezar={() => void empezar()} />}
      </div>

      <footer className="flex h-16 shrink-0 items-center gap-5 border-t border-borde px-5">
        <div className="flex w-48 shrink-0 flex-col gap-1">
          <span className="text-etiqueta text-texto-suave">{t('juego.compasDe', { compas: vista.compas, total: compases })}</span>
          <BarraProgreso
            porcentaje={vista.fase === 'guardando' || vista.fase === 'terminado' ? PORCENTAJE : ((vista.compas - 1) / compases) * PORCENTAJE}
            etiqueta={t('juego.progreso')}
            texto={t('juego.compasDe', { compas: vista.compas, total: compases })}
          />
        </div>
        <div className="ml-auto">
          <Leyenda ritmoPuntuado={vista.ritmoPuntuado} />
        </div>
      </footer>
    </>
  )
}
