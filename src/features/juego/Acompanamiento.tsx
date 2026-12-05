import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { crearControladorAcompanamiento, type ControladorAcompanamiento, type RelojJuego } from '../../juego/acompanamiento.ts'
import { Partitura } from '../../notation/Partitura.tsx'
import type { ControlSonido, EstadoSonido } from '../../notation/sonido.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { ControlesSonido } from '../repertorio/SonidoObra.tsx'
import { ERROR_LECTURA, useArchivoObra } from '../repertorio/useArchivoObra.ts'
import { usePreferenciasSonido } from '../repertorio/usePreferenciasSonido.ts'

interface PropsAcompanamiento {
  /** Id en `archivos` del MusicXML de la obra; sin él no hay acompañamiento. */
  archivo: string | undefined
  /** El reloj de la partida, leído en cada fotograma (V4-D8: la vista de juego manda). */
  leerReloj: () => RelojJuego
}

const CLASE_AVISO = 'absolute bottom-2 left-12 m-0 max-w-sm rounded-boton bg-superficie px-3 py-1.5 text-secundario text-texto-suave shadow-sm'

/**
 * Acompañamiento de una obra en la vista de juego (V4.8b2): la 2.ª guitarra (V4-D3) suena con la partida, con el
 * volumen y «Que suene mi parte» de los ajustes. Solo es sonido: la evaluación no lo ve.
 *
 * El reproductor es el de una `Partitura` dibujada fuera de la pantalla: alphaTab necesita un elemento y una partitura
 * cargada para generar el MIDI, y así se reutiliza el mismo envoltorio (y sus tests) que la ficha. Fuera de la vista,
 * alphaTab no pinta los trozos de la partitura (carga perezosa), así que apenas cuesta.
 * Se prepara al abrir la vista, para que el sonido esté listo al empezar. Si falla, se avisa y se toca en silencio.
 *
 * En el PC va el panel «Sonido» a la derecha (maqueta `Juego-PC-Tira`); en el móvil, en horizontal, no cabe sin tapar
 * la pista: allí valen las preferencias elegidas en la ficha.
 * Un aviso breve (V4-D16) recomienda auriculares mientras el sonido no falla; no bloquea nada. Si falla, lo sustituye el
 * aviso de que se toca sin acompañamiento.
 */
export function Acompanamiento({ archivo, leerReloj }: PropsAcompanamiento) {
  const { t } = useTranslation()
  const contenido = useArchivoObra(archivo)
  const preferencias = usePreferenciasSonido()
  const [estado, setEstado] = useState<EstadoSonido>()
  const [fallida, setFallida] = useState(false)
  const controlador = useRef<ControladorAcompanamiento | null>(null)
  const lector = useRef(leerReloj)
  useEffect(() => {
    lector.current = leerReloj
  }, [leerReloj])

  const alListo = useCallback((control: ControlSonido) => {
    controlador.current = crearControladorAcompanamiento(control)
  }, [])
  // El controlador recibe el estado al momento (no tras pintar), para no repetir una orden con un estado viejo.
  // Tras un fallo alphaTab ya está destruido: el bucle no debe seguir dando órdenes a su reproductor.
  const alFallar = useCallback(() => {
    controlador.current = null
    setFallida(true)
  }, [])
  const alCambiarSonido = useCallback((nuevo: EstadoSonido) => {
    controlador.current?.alCambiarEstado(nuevo)
    setEstado(nuevo)
  }, [])

  useEffect(() => {
    let fotograma = 0
    const bucle = () => {
      controlador.current?.actualizar(lector.current())
      fotograma = requestAnimationFrame(bucle)
    }
    fotograma = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(fotograma)
  }, [])

  const sinArchivo = contenido === null || contenido === ERROR_LECTURA
  const sinSonido = sinArchivo || fallida || estado === 'error'

  return (
    <>
      {contenido && contenido !== ERROR_LECTURA && !fallida && (
        <div aria-hidden="true" inert data-acompanamiento={estado ?? 'preparando'} className="pointer-events-none fixed top-0 -left-[200vw] w-3xl">
          <Partitura
            musicXml={contenido}
            sonido={{ volumenAcompanamiento: preferencias.volumenAcompanamiento, sueneMiParte: preferencias.sueneMiParte }}
            alListo={alListo}
            alCambiarSonido={alCambiarSonido}
            alFallar={alFallar}
          />
        </div>
      )}
      {/* Mismo sitio para los dos avisos (no coinciden): abajo a la izquierda, sin tapar los controles ni la 1.ª cuerda. */}
      <p role="status" className={CLASE_AVISO}>
        {t(sinSonido ? 'juego.sinAcompanamiento' : 'juego.auriculares')}
      </p>

      <aside className="hidden w-80 shrink-0 py-6 pr-6 lg:block">
        <Tarjeta role="region" aria-label={t('repertorio.sonido.titulo')} className="flex flex-col px-5 py-1">
          <EtiquetaSeccion className="mt-3 mb-1">{t('repertorio.sonido.titulo')}</EtiquetaSeccion>
          <ControlesSonido
            volumen={preferencias.volumenAcompanamiento}
            sueneMiParte={preferencias.sueneMiParte}
            alCambiarVolumen={preferencias.cambiarVolumen}
            alCambiarMiParte={preferencias.cambiarMiParte}
          />
        </Tarjeta>
      </aside>
    </>
  )
}
