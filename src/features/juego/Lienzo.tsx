import { useEffect, useRef } from 'react'
import { PORCENTAJE } from '../../comun/numeros.ts'
import type { ListaNotas } from '../../data/esquema.ts'
import type { CategoriaResultado } from '../../juego/categoria.ts'
import { PULSOS_PREPARACION } from '../../juego/motorPractica.ts'
import { coloresDelTema, crearDibujoPista, type ColoresPista } from '../../juego/pista/dibujo.ts'
import { disponerPista, MARGEN_VERTICAL, PULSOS_VISIBLES } from '../../juego/pista/disposicion.ts'

/** Lo que el lienzo lee en cada fotograma: dónde va la pista y qué nota se espera. */
export interface EstadoPista {
  posicion: number
  esperada: number | null
  /** Solo en actuación: resultado de cada nota decidida. */
  categorias?: ReadonlyMap<number, CategoriaResultado>
}

/** Nombres de las cuerdas al aire, de la 1.ª (arriba) a la 6.ª (ui.md §4). */
const NOMBRES_CUERDAS = ['e', 'B', 'G', 'D', 'A', 'E'] as const

function finDe(lista: ListaNotas): number {
  return Math.max(0, ...lista.notas.map((nota) => nota.inicio + nota.duracion))
}

/** Cambia cuando cambia el tema (atributo `data-tema` o el del dispositivo): hay que resolver otra vez los colores. */
function alCambiarTema(avisar: () => void): () => void {
  const observador = new MutationObserver(avisar)
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
  const consulta = window.matchMedia('(prefers-color-scheme: dark)')
  consulta.addEventListener('change', avisar)
  return () => {
    observador.disconnect()
    consulta.removeEventListener('change', avisar)
  }
}

/**
 * Lienzo de la pista (PixiJS): en cada fotograma lee dónde va la pista (`leer`) y la dibuja. Antes de empezar, la
 * muestra quieta en la preparación. Si la pantalla se cierra antes de que PixiJS arranque, lo destruye al llegar.
 */
export function Lienzo({ lista, leer, etiqueta, actuacion = false }: { lista: ListaNotas; leer: () => EstadoPista | null; etiqueta: string; actuacion?: boolean }) {
  const contenedor = useRef<HTMLDivElement>(null)
  const lector = useRef(leer)
  useEffect(() => {
    lector.current = leer
  }, [leer])

  useEffect(() => {
    const elemento = contenedor.current
    if (!elemento) return
    let cancelado = false
    let fotograma = 0
    let destruir = () => {}
    let colores: ColoresPista = coloresDelTema(elemento)
    const dejarDeOir = alCambiarTema(() => (colores = coloresDelTema(elemento)))
    // En reposo, en práctica se marca la primera nota como esperada; en actuación no se espera a ninguna.
    const reposo: EstadoPista = actuacion
      ? { posicion: (lista.notas[0]?.inicio ?? 0) - PULSOS_PREPARACION, esperada: null, categorias: new Map() }
      : { posicion: (lista.notas[0]?.inicio ?? 0) - PULSOS_PREPARACION, esperada: lista.notas[0]?.i ?? null }
    const compas = lista.compas[0] ?? { pulso: 0, numerador: 4, denominador: 4 }
    const finPulsos = finDe(lista)

    ;(async () => {
      // Los trastes se rasterizan con la fuente de la app: se espera a que esté cargada.
      await document.fonts.ready
      if (cancelado) return
      const dibujo = await crearDibujoPista(elemento)
      if (cancelado) return dibujo.destruir()
      destruir = () => dibujo.destruir()
      const pintar = () => {
        const { posicion, esperada, categorias } = lector.current() ?? reposo
        const disposicion = disponerPista({
          ancho: elemento.clientWidth,
          alto: elemento.clientHeight,
          numeroCuerdas: NOMBRES_CUERDAS.length,
          posicion,
          notas: lista.notas,
          esperada,
          categorias,
          compas,
          finPulsos: finPulsos + PULSOS_VISIBLES,
        })
        dibujo.dibujar(disposicion, colores)
        fotograma = requestAnimationFrame(pintar)
      }
      pintar()
    })().catch((error: unknown) => {
      // Sin WebGL no hay pista; la práctica sigue funcionando con la tarjeta "Te espero".
      console.error('No se ha podido dibujar la pista', error)
    })

    return () => {
      cancelado = true
      cancelAnimationFrame(fotograma)
      dejarDeOir()
      destruir()
    }
  }, [lista, actuacion])

  return (
    <div className="relative h-full w-full">
      <div ref={contenedor} role="img" aria-label={etiqueta} className="absolute inset-0 left-8" />
      {NOMBRES_CUERDAS.map((nombre, i) => (
        <span
          key={nombre + i}
          aria-hidden="true"
          className="absolute left-2 -translate-y-1/2 font-titulos text-cita text-texto-inactivo italic"
          style={{ top: `${(MARGEN_VERTICAL + (i * (1 - 2 * MARGEN_VERTICAL)) / (NOMBRES_CUERDAS.length - 1)) * PORCENTAJE}%` }}
        >
          {nombre}
        </span>
      ))}
    </div>
  )
}
