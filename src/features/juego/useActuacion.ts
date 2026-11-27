import { useCallback, useEffect, useRef, useState } from 'react'
import { ErrorCaptura, type Captura, type MotivoFallo } from '../../audio/captura/captura.ts'
import type { BaseSolfa } from '../../data/base.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { leerCalibracion } from '../../data/calibraciones.ts'
import type { ListaNotas } from '../../data/esquema.ts'
import { idDispositivo, idEquipoAudio } from '../../data/dispositivo.ts'
import type { Puntuacion } from '../../evaluacion/puntuacion.ts'
import { categoriaDe, type CategoriaResultado } from '../../juego/categoria.ts'
import { crearMotorActuacion, type MotorActuacion } from '../../juego/motorActuacion.ts'
import { crearOyente, type Oyente } from '../../juego/oyente.ts'
import { useCaptura } from '../comun/useCaptura.ts'
import type { EstadoPista } from './usePractica.ts'

export type FaseActuacion = 'inicio' | 'pidiendo' | 'tocando' | 'terminado' | 'error'

export interface VistaActuacion {
  fase: FaseActuacion
  motivo?: MotivoFallo
  /** `null` hasta saber si hay calibración (se sabe al abrir el micrófono, por su nombre). */
  ritmoPuntuado: boolean | null
  /** Compás por el que va la pista (1, 2…). */
  compas: number
  puntuacion: Puntuacion | null
}

/** Retardo calibrado de este dispositivo y micrófono (R-CAL-2), o `null` si no hay (R-CAL-4). */
async function retardoGuardado(base: BaseSolfa, captura: Captura): Promise<number | null> {
  const [dispositivo, equipo] = await Promise.all([idDispositivo(base), idEquipoAudio(captura.nombreMicrofono)])
  return (await leerCalibracion(base, dispositivo, equipo))?.retardoMs ?? null
}

/**
 * Modo actuación de la vista de juego (R-PUNT): la pista no se para; cada nota oída se puntúa y su resultado se
 * pinta sobre la nota. En cada fotograma se cierran las notas cuya ventana pasó. Al terminar se suelta el micrófono.
 */
export function useActuacion(lista: ListaNotas, grado: number) {
  const base = useBase()
  const { abrir, soltar, actual, montado } = useCaptura()
  const motor = useRef<MotorActuacion | null>(null)
  const categorias = useRef(new Map<number, CategoriaResultado>())
  const [vista, setVista] = useState<VistaActuacion>({ fase: 'inicio', ritmoPuntuado: null, compas: 1, puntuacion: null })

  /** Recoge los resultados nuevos del motor; actualiza la pantalla solo si cambió algo. */
  const recoger = useCallback(() => {
    const m = motor.current
    const instante = actual()?.ahoraS()
    if (!m || instante === undefined) return
    m.cerrarHasta(instante)
    const notas = m.notas()
    m.resultados().forEach((resultado, indice) => {
      const nota = notas[indice]
      if (resultado && nota && !categorias.current.has(nota.i)) categorias.current.set(nota.i, categoriaDe(resultado, m.ritmoPuntuado))
    })
    const pendiente = notas.find((nota) => !categorias.current.has(nota.i))
    const compas = pendiente?.compas ?? notas.at(-1)?.compas ?? 1
    if (m.terminado()) {
      soltar()
      setVista((previa) => ({ ...previa, fase: 'terminado', puntuacion: m.puntuacion() }))
    } else {
      setVista((previa) => (previa.compas === compas ? previa : { ...previa, compas }))
    }
  }, [actual, soltar])

  // Mientras se toca, cada fotograma: cerrar notas vencidas y recoger resultados.
  useEffect(() => {
    if (vista.fase !== 'tocando') return
    let fotograma = 0
    const bucle = () => {
      recoger()
      fotograma = requestAnimationFrame(bucle)
    }
    fotograma = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(fotograma)
  }, [vista.fase, recoger])

  const empezar = useCallback(async () => {
    // Un reintento tras un error empieza de cero: sin resultados ni motor de la vez anterior.
    categorias.current.clear()
    motor.current = null
    setVista((previa) => ({ ...previa, fase: 'pidiendo', motivo: undefined, compas: 1, puntuacion: null }))
    let oyente: Oyente | undefined
    try {
      const captura = await abrir((bloque, inicioS) => {
        try {
          oyente?.anadir(bloque, inicioS)
        } catch {
          oyente = undefined
          soltar()
          if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: 'otro' }))
        }
      })
      if (!captura) return
      const [listo, retardoMs] = await Promise.all([
        crearOyente(captura.frecuenciaMuestreo, (nota) => motor.current?.oir(nota)),
        // Si no se puede leer la calibración, se toca igual sin puntuar el ritmo (R-CAL-4), con su aviso.
        retardoGuardado(base, captura).catch(() => null),
      ])
      if (!montado()) return
      // La pista arranca cuando ya se puede oír, como en práctica.
      const nuevo = crearMotorActuacion(lista, captura.ahoraS(), { grado, retardoMs })
      motor.current = nuevo
      oyente = listo
      setVista((previa) => ({ ...previa, fase: 'tocando', ritmoPuntuado: nuevo.ritmoPuntuado }))
    } catch (error) {
      soltar()
      if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' }))
    }
  }, [abrir, base, grado, lista, montado, soltar])

  /** Para el lienzo, en cada fotograma: dónde va la pista y el resultado de cada nota decidida. */
  const leerPista = useCallback((): EstadoPista | null => {
    const m = motor.current
    if (!m) return null
    const instante = actual()?.ahoraS()
    // Terminada (micrófono ya suelto), la pista se queda en el final de la última nota.
    const ultima = m.notas().at(-1)
    const posicion = instante === undefined ? (ultima ? ultima.inicio + ultima.duracion : 0) : m.posicion(instante)
    return { posicion, esperada: null, categorias: categorias.current }
  }, [actual])

  return { vista, empezar, leerPista }
}
