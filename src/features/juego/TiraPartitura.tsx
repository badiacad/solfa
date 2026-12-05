import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { RelojJuego } from '../../juego/acompanamiento.ts'
import { posicionTira, type MarcaTira } from '../../juego/posicionTira.ts'
import { Partitura, type PartituraProps } from '../../notation/Partitura.tsx'
import type { EstadoSonido } from '../../notation/sonido.ts'
import { EtiquetaSeccion } from '../../ui/Bloques.tsx'
import { unirClases } from '../../ui/clases.ts'

/** Tarjeta de la maqueta `Juego-PC-Tira`: debajo de la pista, de unos 150 px, solo en el PC (`lg`). */
const CLASE_TARJETA = 'items-center gap-5 lg:mx-4 lg:mb-4 lg:flex lg:h-[150px] lg:shrink-0 lg:overflow-hidden lg:rounded-tarjeta lg:border lg:border-borde lg:bg-superficie lg:px-5'

/**
 * En el móvil no hay tira (en horizontal no cabe sin tapar la pista), pero la misma partitura sigue montada para el
 * sonido: fuera de la pantalla y sin ser visible ni para los lectores ni para el teclado (`invisible` conserva el ancho).
 */
const CLASE_SOLO_SONIDO = 'pointer-events-none invisible fixed top-0 -left-[200vw] flex w-3xl lg:pointer-events-auto lg:visible lg:static lg:w-auto'

/** Dónde queda la nota que toca respecto al ancho visible de la tira (así se ven también las siguientes). */
const ANCLA_EN_LA_TIRA = 0.25

function Marco({ className, children }: { className: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('juego.tira.titulo')} className={unirClases(CLASE_TARJETA, className)}>
      <EtiquetaSeccion className="shrink-0 rotate-180 [writing-mode:vertical-rl]">{t('juego.tira.etiqueta')}</EtiquetaSeccion>
      {children}
    </section>
  )
}

/** Si la partitura no se puede dibujar (alphaTab o el archivo): aviso breve en el sitio de la tira; la partida sigue. */
export function TiraSinPartitura() {
  const { t } = useTranslation()
  return (
    <Marco className="hidden">
      <p className="m-0 text-secundario text-texto-suave">{t('juego.tira.error')}</p>
    </Marco>
  )
}

type PropsPartitura = Pick<PartituraProps, 'musicXml' | 'sonido' | 'alListo' | 'alCambiarSonido' | 'alFallar'>

interface PropsTira extends PropsPartitura {
  /** El reloj de la partida, leído en cada fotograma (V4-D17: la tira sigue la partida, no al reproductor). */
  leerReloj: () => RelojJuego
  /** Estado del sonido, para quien lo pregunte (tests y e2e). */
  estado: EstadoSonido | undefined
}

/**
 * Tira de partitura (V4.9): pentagrama y tablatura de tu pista en una línea, que se desplaza con el pulso de la partida y
 * resalta la nota que toca. La `Partitura` es la misma que suena (V4-D18: una sola instancia de alphaTab): dibuja solo la
 * primera pista, que es la tuya, pero genera el sonido de las dos.
 * Es decorativa respecto a la pista, que es la fuente accesible: lleva una etiqueta fija y no anuncia cada cambio.
 */
export function TiraPartitura({ leerReloj, estado, ...partitura }: PropsTira) {
  const { t } = useTranslation()
  const figura = useRef<HTMLElement>(null)
  const interior = useRef<HTMLDivElement>(null)
  const resaltado = useRef<HTMLSpanElement>(null)
  const marcas = useRef<MarcaTira[]>([])
  // Lo último pintado, para no tocar el DOM en cada fotograma si no cambia nada.
  const pintado = useRef<string | undefined>(undefined)
  const lector = useRef(leerReloj)
  useEffect(() => {
    lector.current = leerReloj
  }, [leerReloj])

  const alMarcar = useCallback((nuevas: MarcaTira[]) => {
    marcas.current = nuevas
    pintado.current = undefined
  }, [])

  useEffect(() => {
    let fotograma = 0
    const bucle = () => {
      fotograma = requestAnimationFrame(bucle)
      const reloj = lector.current()
      // Terminada, se queda donde acabó; sin marcas aún, no hay nada que seguir.
      if (marcas.current.length === 0 || (reloj.pulso === null && reloj.fin)) return
      const marco = figura.current
      const contenido = interior.current
      const marca = resaltado.current
      if (!marco || !contenido || !marca) return
      const { indice, x } = posicionTira(marcas.current, reloj.pulso)
      const visible = marco.clientWidth
      const desplazamiento = Math.min(Math.max(0, x - visible * ANCLA_EN_LA_TIRA), Math.max(0, contenido.scrollWidth - visible))
      const huella = `${indice}|${desplazamiento}`
      if (huella === pintado.current) return
      pintado.current = huella
      contenido.style.transform = `translateX(${-desplazamiento}px)`
      const nota = indice === null ? undefined : marcas.current[indice]
      marca.hidden = !nota
      if (nota) Object.assign(marca.style, { left: `${nota.izquierda}px`, width: `${nota.ancho}px` })
      marco.dataset.nota = String(indice ?? '')
    }
    fotograma = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(fotograma)
  }, [])

  return (
    <Marco className={CLASE_SOLO_SONIDO}>
      <figure
        ref={figura}
        role="img"
        aria-label={t('juego.tira.figura')}
        data-acompanamiento={estado ?? 'preparando'}
        className="relative m-0 h-full min-w-0 flex-1 overflow-hidden"
      >
        <div ref={interior} className="relative h-full">
          <Partitura {...partitura} disposicion="horizontal" alMarcar={alMarcar} />
          <span ref={resaltado} hidden aria-hidden="true" className="pointer-events-none absolute inset-y-0 rounded-boton bg-dorado/25" />
        </div>
      </figure>
    </Marco>
  )
}
