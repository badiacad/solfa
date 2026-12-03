import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { guardarAjustes, IDIOMAS_AJUSTE, OBJETIVO_DIARIO_RECOMENDADO } from '../../data/ajustes.ts'
import { INSTRUMENTO_ACTUAL, INSTRUMENTOS_DISPONIBLES, ITINERARIO_ACTUAL, ITINERARIOS_DISPONIBLES } from '../../contenido/catalogoActual.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { idiomaEnUso } from '../../i18n/idiomas.ts'
import { hashDe } from '../../app/rutas.ts'
import { usePedirSincronizacion } from '../../sync/usePedirSincronizacion.ts'
import { Boton } from '../../ui/Boton.tsx'
import { PantallaPaso } from './PantallaPaso.tsx'
import {
  Bienvenida,
  OpcionesIdioma,
  OpcionesInstrumento,
  OpcionesItinerario,
  OpcionesObjetivo,
  type Idioma,
  type Instrumento,
  type Itinerario,
  type Objetivo,
} from './Pasos.tsx'

const PASO_IDIOMA = 1
const PASO_INSTRUMENTO = 2
const PASO_ITINERARIO = 3

function comoIdioma(idioma: string): Idioma {
  return IDIOMAS_AJUSTE.find((valor) => valor === idioma) ?? 'es'
}

/** Primer uso en 4 pasos cortos, una pregunta por pantalla (U10, maquetas P1). */
export function PrimerUso() {
  const { t, i18n } = useTranslation()
  const base = useBase()
  const pedirSincronizacion = usePedirSincronizacion()
  // El idioma "detectado" es el del dispositivo al abrir la app; no cambia al elegir otro.
  const [detectado] = useState(() => comoIdioma(idiomaEnUso(i18n)))
  const [paso, setPaso] = useState(PASO_IDIOMA)
  const [idioma, setIdioma] = useState<Idioma>(detectado)
  const [instrumento, setInstrumento] = useState<Instrumento>(INSTRUMENTOS_DISPONIBLES[0] ?? INSTRUMENTO_ACTUAL)
  const [itinerario, setItinerario] = useState<Itinerario>(ITINERARIOS_DISPONIBLES[0] ?? ITINERARIO_ACTUAL)
  const [objetivo, setObjetivo] = useState<Objetivo>(OBJETIVO_DIARIO_RECOMENDADO)
  const [guardando, setGuardando] = useState(false)
  const [errorAlGuardar, setErrorAlGuardar] = useState(false)

  const continuar = <Boton onClick={() => setPaso(paso + 1)}>{t('primerUso.continuar')}</Boton>
  const volver = () => setPaso(paso - 1)

  async function empezar() {
    setGuardando(true)
    setErrorAlGuardar(false)
    try {
      await guardarAjustes(base, { idioma, instrumento, itinerario, objetivoDiario: objetivo })
      pedirSincronizacion()
      // Después del primer uso, la prueba de sonido y la calibración (S11.1); se pueden dejar para luego.
      window.location.hash = hashDe('calibracion')
    } catch {
      setErrorAlGuardar(true)
      setGuardando(false)
    }
  }

  if (paso === PASO_IDIOMA) {
    return (
      <PantallaPaso paso={paso} titulo={t('primerUso.idioma.titulo')} texto={t('primerUso.idioma.texto')} pie={continuar} cabecera={<Bienvenida />}>
        <OpcionesIdioma
          valor={idioma}
          detectado={detectado}
          alCambiar={(nuevo) => {
            setIdioma(nuevo)
            void i18n.changeLanguage(nuevo)
          }}
        />
      </PantallaPaso>
    )
  }

  if (paso === PASO_INSTRUMENTO) {
    return (
      <PantallaPaso paso={paso} alVolver={volver} titulo={t('primerUso.instrumento.titulo')} texto={t('primerUso.instrumento.texto')} pie={continuar}>
        <OpcionesInstrumento valor={instrumento} alCambiar={setInstrumento} />
      </PantallaPaso>
    )
  }

  if (paso === PASO_ITINERARIO) {
    return (
      <PantallaPaso paso={paso} alVolver={volver} titulo={t('primerUso.itinerario.titulo')} texto={t('primerUso.itinerario.texto')} pie={continuar}>
        <OpcionesItinerario valor={itinerario} alCambiar={setItinerario} />
      </PantallaPaso>
    )
  }

  return (
    <PantallaPaso
      paso={paso}
      alVolver={volver}
      titulo={t('primerUso.objetivo.titulo')}
      texto={t('primerUso.objetivo.texto')}
      pie={
        <>
          <p className="m-0 text-center text-secundario text-texto-suave">{t('primerUso.objetivo.nota')}</p>
          {errorAlGuardar && (
            <p role="alert" className="m-0 text-center text-secundario text-aviso">
              {t('primerUso.errorAlGuardar')}
            </p>
          )}
          <Boton disabled={guardando} onClick={() => void empezar()}>
            {t('primerUso.empezar')}
          </Boton>
        </>
      }
    >
      <OpcionesObjetivo valor={objetivo} alCambiar={setObjetivo} />
    </PantallaPaso>
  )
}
