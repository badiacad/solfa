import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDeLeccion } from '../../app/rutas.ts'
import { PORCENTAJE } from '../../comun/numeros.ts'
import { ID_PRUEBA_ACTUAL } from '../../contenido/catalogoActual.ts'
import { tipoDeId } from '../../contenido/ids.ts'
import { nombreNota } from '../../contenido/notas.ts'
import type { NotaEsperada } from '../../data/esquema.ts'
import { useNombresNotas } from '../../i18n/useNombresNotas.ts'
import { relojDePractica } from '../../juego/acompanamiento.ts'
import { consejoDe } from '../../juego/consejo.ts'
import { TEMPO_MAXIMO } from '../../juego/motorPractica.ts'
import type { UltimaOida } from '../../juego/motorPractica.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import { BOTON_REDONDO, Cabecera, medidasDe, PantallaEmpezar, ZonaJuego, type ModoJuego } from './Comunes.tsx'
import { Lienzo } from './Lienzo.tsx'
import { PartidaActuacion } from './PartidaActuacion.tsx'
import { Resultado } from './Resultado.tsx'
import { ResumenPractica } from './ResumenPractica.tsx'
import type { FinalActuacion } from './useActuacion.ts'
import { esObra, useEjercicio, useObra, type DatosEjercicio, type DatosJuego } from './useEjercicio.ts'
import { usePractica, type FinalPractica, type VistaPractica } from './usePractica.ts'

/** Lo que dice "Te espero": la nota que falta y, si ha sonado otra, cuál y qué hacer. Una sola fuente para la barra y la tarjeta. */
function useTextosTeEspero(esperada: NotaEsperada, ultimaOida: UltimaOida | null) {
  const { t } = useTranslation()
  const nombres = useNombresNotas()
  const fallida = ultimaOida && ultimaOida.resultado !== 'correcta' && ultimaOida.esperada.i === esperada.i ? ultimaOida : null
  const consejo = fallida && consejoDe(esperada.midi, fallida.midi)
  const nota = t('juego.nota', { nota: nombreNota(esperada.midi, nombres), cuerda: esperada.cuerda, traste: esperada.traste })
  if (!fallida || !consejo) return { nota, haSonado: null }
  const detalle =
    consejo.tipo === 'subir' || consejo.tipo === 'bajar'
      ? `: ${t(`juego.consejo.${consejo.tipo}`, { count: consejo.trastes })}`
      : consejo.tipo !== 'otra' && `: ${t(`juego.consejo.${consejo.tipo}`)}`
  return { nota, haSonado: `${t('juego.haSonado', { nota: nombreNota(fallida.midi, nombres) })}${detalle || ''}` }
}

interface PropsTeEspero {
  esperada: NotaEsperada
  ultimaOida: UltimaOida | null
  /** `barra`: en la barra de abajo, solo por debajo de `lg`; `tarjeta`: sobre la pista, solo en el PC. */
  variante: 'barra' | 'tarjeta'
}

/** "Te espero" (maqueta `Juego-Practica`). En el móvil va en la barra (no tapa la línea dorada); en el PC, abajo a la derecha. */
export function TeEspero({ esperada, ultimaOida, variante }: PropsTeEspero) {
  const { t } = useTranslation()
  const { nota, haSonado } = useTextosTeEspero(esperada, ultimaOida)
  if (variante === 'barra') {
    return (
      <div className="flex min-w-0 flex-1 flex-col text-etiqueta lg:hidden">
        <span className="line-clamp-1 font-semibold">
          {t('juego.teEspero')}: {nota}
        </span>
        {haSonado && (
          <span role="status" className="line-clamp-1 font-semibold text-aviso">
            {haSonado}
          </span>
        )}
      </div>
    )
  }
  return (
    <Tarjeta className="absolute right-6 bottom-6 hidden w-te-espero flex-col gap-1.5 px-4 py-3.5 shadow-sm lg:flex">
      <EtiquetaSeccion>{t('juego.teEspero')}</EtiquetaSeccion>
      <span className="font-titulos text-titulo2">{nota}</span>
      {haSonado && (
        <span role="status" className="flex items-center gap-1.5 text-secundario font-semibold text-aviso">
          <Icono nombre="cerrar" tamano={14} trazo={2.6} />
          {haSonado}
        </span>
      )}
    </Tarjeta>
  )
}

function Superpuesto({ vista, alEmpezar }: { vista: VistaPractica; alEmpezar: () => void }) {
  const { t } = useTranslation()
  if (vista.fase === 'tocando' && vista.esperada) return <TeEspero variante="tarjeta" esperada={vista.esperada} ultimaOida={vista.ultimaOida} />
  if (vista.fase === 'tocando' || vista.fase === 'guardando' || vista.fase === 'terminado') return null
  return (
    <PantallaEmpezar texto={t('juego.antes')} fase={vista.fase} motivo={vista.motivo} alEmpezar={alEmpezar} />
  )
}

interface PropsPractica {
  datos: DatosJuego
  tempoInicial: number
  alCambiarModo: (modo: ModoJuego) => void
  /** Con el intento ya guardado (o sin poder guardarlo): la vista de juego pasa al resumen (P8). */
  alTerminar: (final: FinalPractica) => void
}

function PartidaPractica({ datos, tempoInicial, alCambiarModo, alTerminar }: PropsPractica) {
  const { t } = useTranslation()
  const { vista, empezar, cambiarTempo, alternarPausa, leerPista } = usePractica(datos.id, datos.lista, tempoInicial)
  const final = vista.fase === 'terminado' ? vista.final : null
  useEffect(() => {
    if (final) alTerminar(final)
  }, [final, alTerminar])
  const { ppm, compases } = medidasDe(datos.lista)
  const compasActual = vista.esperada?.compas ?? compases
  const tocando = vista.fase === 'tocando'
  const terminada = vista.fase === 'guardando' || vista.fase === 'terminado'
  const inicios = useMemo(() => new Map(datos.lista.notas.map((nota) => [nota.i, nota.inicio])), [datos.lista])
  // La esperada se lee de la pista (al momento), no de `vista`: tras sonar la nota, `vista` llega un render más tarde.
  const leerReloj = useCallback(() => {
    const pista = leerPista()
    const esperada = pista?.esperada
    return relojDePractica({
      tocando,
      terminada,
      posicion: pista?.posicion ?? null,
      pausado: vista.pausado,
      tempoPorcentaje: vista.tempoPorcentaje,
      inicioEsperada: esperada === null || esperada === undefined ? null : (inicios.get(esperada) ?? null),
    })
  }, [leerPista, tocando, terminada, vista.pausado, vista.tempoPorcentaje, inicios])

  return (
    <>
      <Cabecera datos={datos} modo="practica" alCambiarModo={alCambiarModo}>
        <button
          type="button"
          aria-label={t(vista.pausado ? 'juego.seguir' : 'juego.pausa')}
          disabled={!tocando}
          onClick={alternarPausa}
          className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}
        >
          <Icono nombre={vista.pausado ? 'reproducir' : 'pausa'} tamano={18} trazo={2} />
        </button>
      </Cabecera>

      <ZonaJuego datos={datos} leerReloj={leerReloj}>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden px-4">
          <Lienzo lista={datos.lista} leer={leerPista} etiqueta={t('juego.pista')} />
          <Superpuesto vista={vista} alEmpezar={() => void empezar()} />
        </div>
      </ZonaJuego>

      <footer className="flex h-16 shrink-0 items-center gap-3.5 border-t border-borde px-5">
        <div role="group" aria-label={t('juego.tempo')} className="flex items-center gap-1">
          <button type="button" aria-label={t('juego.bajarTempo')} disabled={!tocando} onClick={() => cambiarTempo(-1)} className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}>
            −
          </button>
          <span className="w-24 text-center text-cuerpo tabular-nums">
            {t('juego.tempoValor', { ppm: Math.round((ppm * vista.tempoPorcentaje) / PORCENTAJE), porcentaje: vista.tempoPorcentaje })}
          </span>
          <button type="button" aria-label={t('juego.subirTempo')} disabled={!tocando} onClick={() => cambiarTempo(1)} className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}>
            +
          </button>
        </div>
        {tocando && vista.esperada && <TeEspero variante="barra" esperada={vista.esperada} ultimaOida={vista.ultimaOida} />}
        <span className="ml-auto shrink-0 text-etiqueta text-texto-suave">{t('juego.estado', { compas: compasActual, total: compases })}</span>
      </footer>
    </>
  )
}

function Aviso({ datos, texto }: { datos: DatosEjercicio | null; texto: string }) {
  const { t } = useTranslation()
  return (
    <section className="flex min-h-dvh flex-col items-center justify-center gap-4 p-margen-movil text-center">
      <p className="m-0 text-cuerpo text-texto-suave">{texto}</p>
      {datos && (
        <Boton asChild variante="secundario">
          <a href={hashDeLeccion(datos.leccion)}>{t('juego.volverLeccion')}</a>
        </Boton>
      )}
    </section>
  )
}

type Final = { modo: 'actuacion'; datos: FinalActuacion } | { modo: 'practica'; datos: FinalPractica }

/** P7 · Vista de juego (ui.md §4, maquetas `Juego-Practica`, `Juego-Actuacion` y `Juego-PC`). Sin menú: solo salir. */
export function Juego({ id, actuacion = false, modoPrueba = false }: { id: string; actuacion?: boolean; modoPrueba?: boolean }) {
  // Una obra (V4-D4: libre, sin lección) y un ejercicio se leen por caminos distintos.
  return tipoDeId(id) === 'obra' ? <JuegoObra id={id} actuacion={actuacion} /> : <JuegoEjercicio id={id} actuacion={actuacion} modoPrueba={modoPrueba} />
}

function JuegoEjercicio({ id, actuacion, modoPrueba }: { id: string; actuacion: boolean; modoPrueba: boolean }) {
  return <VistaJuego datos={useEjercicio(id, modoPrueba ? ID_PRUEBA_ACTUAL : undefined)} actuacion={actuacion} />
}

function JuegoObra({ id, actuacion }: { id: string; actuacion: boolean }) {
  return <VistaJuego datos={useObra(id)} actuacion={actuacion} />
}

/** `datos`: `undefined` mientras se leen y `null` si no existen. */
function VistaJuego({ datos, actuacion }: { datos: DatosJuego | null | undefined; actuacion: boolean }) {
  const { t } = useTranslation()
  // Repetir o cambiar de modo crea una partida nueva desde cero (motor, oyente y micrófono).
  const [partida, setPartida] = useState(0)
  const [modo, setModo] = useState<ModoJuego>(actuacion ? 'actuacion' : 'practica')
  const [tempoPractica, setTempoPractica] = useState(TEMPO_MAXIMO)
  // Al acabar, el resultado o el resumen (P8) sustituyen a la vista de juego, en cualquier orientación.
  const [final, setFinal] = useState<Final | null>(null)
  const nuevaPartida = useCallback((nuevoModo: ModoJuego, tempo: number = TEMPO_MAXIMO) => {
    setModo(nuevoModo)
    setTempoPractica(tempo)
    setFinal(null)
    setPartida((n) => n + 1)
  }, [])
  const alTerminarActuacion = useCallback((datosFinal: FinalActuacion) => setFinal({ modo: 'actuacion', datos: datosFinal }), [])
  const alTerminarPractica = useCallback((datosFinal: FinalPractica) => setFinal({ modo: 'practica', datos: datosFinal }), [])
  if (datos === undefined) return null
  if (datos === null) return <Aviso datos={null} texto={t('juego.noExiste')} />
  // Los ejercicios de la prueba de nivel se tocan aunque su lección siga bloqueada (R-PROG-3).
  if (!esObra(datos) && datos.estadoLeccion === 'bloqueada' && !datos.pruebaId) return <Aviso datos={datos} texto={t('leccion.bloqueada')} />
  if (final?.modo === 'actuacion') return <Resultado datos={datos} final={final.datos} alRepetir={() => nuevaPartida('actuacion')} />
  if (final?.modo === 'practica') {
    return (
      <ResumenPractica
        datos={datos}
        final={final.datos}
        alPracticar={(tempo) => nuevaPartida('practica', tempo)}
        alPasarActuacion={() => nuevaPartida('actuacion')}
      />
    )
  }

  return (
    <>
      {/* En el móvil se toca en horizontal (U5): en vertical se pide girarlo. */}
      <section className="hidden min-h-dvh flex-col items-center justify-center gap-3 p-margen-movil text-center portrait:max-lg:flex">
        <Icono nombre="girar" tamano={40} trazo={1.6} className="text-acento-texto" />
        <p className="m-0 text-cuerpo">{t('juego.girar')}</p>
      </section>
      <section className="flex h-dvh flex-col portrait:max-lg:hidden">
        {modo === 'practica' ? (
          <PartidaPractica key={partida} datos={datos} tempoInicial={tempoPractica} alCambiarModo={setModo} alTerminar={alTerminarPractica} />
        ) : (
          <PartidaActuacion key={partida} datos={datos} alCambiarModo={setModo} alTerminar={alTerminarActuacion} />
        )}
      </section>
    </>
  )
}
