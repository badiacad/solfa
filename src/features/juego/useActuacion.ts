import { useCallback, useEffect, useRef, useState } from 'react'
import type { Captura, MotivoFallo } from '../../audio/captura/captura.ts'
import type { BaseSolfa } from '../../data/base.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { leerCalibracion } from '../../data/calibraciones.ts'
import type { ListaNotas, NotaEsperada } from '../../data/esquema.ts'
import { idDispositivo, idEquipoAudio } from '../../data/dispositivo.ts'
import { usePedirSincronizacion } from '../../sync/usePedirSincronizacion.ts'
import { guardarIntento, type IntentoGuardado, type NuevoIntento } from '../../data/intentos.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import type { Puntuacion } from '../../evaluacion/puntuacion.ts'
import { categoriaDe, recuento, type CategoriaResultado } from '../../juego/categoria.ts'
import { crearMotorActuacion, type MotorActuacion } from '../../juego/motorActuacion.ts'
import type { EstadoPista } from './Lienzo.tsx'
import { useArranque } from './useArranque.ts'

export type FaseActuacion = 'inicio' | 'pidiendo' | 'tocando' | 'guardando' | 'terminado' | 'error'

/** Lo que muestra la pantalla de resultado (P8). */
export interface FinalActuacion {
  puntuacion: Puntuacion
  cuentas: Record<CategoriaResultado, number>
  /** `null` si no se pudo guardar el intento: el resultado se enseña igual, con su aviso. */
  guardado: IntentoGuardado | null
}

export interface VistaActuacion {
  fase: FaseActuacion
  motivo?: MotivoFallo
  /** `null` hasta saber si hay calibración (se sabe al abrir el micrófono, por su nombre). */
  ritmoPuntuado: boolean | null
  /** Compás por el que va la pista (1, 2…). */
  compas: number
  final: FinalActuacion | null
}

/** Tempo de la actuación: siempre el de la obra (R-PUNT). */
const TEMPO_ACTUACION = 100

/** Retardo calibrado de este dispositivo y micrófono (R-CAL-2), o `null` si no hay (R-CAL-4). */
async function retardoGuardado(base: BaseSolfa, captura: Captura): Promise<number | null> {
  const [dispositivo, equipo] = await Promise.all([idDispositivo(base), idEquipoAudio(captura.nombreMicrofono)])
  return (await leerCalibracion(base, dispositivo, equipo))?.retardoMs ?? null
}

interface Inicio {
  fecha: Date
  retardoMs: number | null
}

/** El intento que se guarda (M4): cada nota decidida con su compás, y el retardo solo si el ritmo puntuó. */
function intentoDe(elemento: string, m: MotorActuacion, notas: readonly NotaEsperada[], puntuacion: Puntuacion, inicio: Inicio): NuevoIntento {
  return {
    elemento,
    instrumento: INSTRUMENTO_ACTUAL,
    modo: 'actuacion',
    inicio: inicio.fecha,
    duracionMs: Math.max(0, Date.now() - inicio.fecha.getTime()),
    tempoPorcentaje: TEMPO_ACTUACION,
    puntuacion,
    calibracionMs: m.ritmoPuntuado ? inicio.retardoMs : null,
    notas: m.resultados().flatMap((resultado, indice) => {
      const nota = notas[indice]
      return resultado && nota ? [{ i: nota.i, tono: resultado.tono, ritmo: resultado.ritmo, compas: nota.compas }] : []
    }),
  }
}

/**
 * Modo actuación de la vista de juego (R-PUNT): la pista no se para; cada nota oída se puntúa y su resultado se
 * pinta sobre la nota. En cada fotograma se cierran las notas cuya ventana pasó. Al terminar se suelta el micrófono.
 */
export function useActuacion(elemento: string, lista: ListaNotas, grado: number) {
  const base = useBase()
  const pedirSincronizacion = usePedirSincronizacion()
  const motor = useRef<MotorActuacion | null>(null)
  const categorias = useRef(new Map<number, CategoriaResultado>())
  const inicio = useRef<Inicio | null>(null)
  const cerrado = useRef(false)
  const [vista, setVista] = useState<VistaActuacion>({ fase: 'inicio', ritmoPuntuado: null, compas: 1, final: null })
  const alError = useCallback((motivo: MotivoFallo) => setVista((previa) => ({ ...previa, fase: 'error', motivo })), [])
  const { arrancar, soltar, actual, montado } = useArranque(alError)
  /** Notas del motor, leídas una vez al crearlo (no cambian): no se copian en cada fotograma. */
  const notasMotor = useRef<readonly NotaEsperada[]>([])

  /** Guarda el intento (M4) y pasa al resultado; si no se puede guardar, el resultado sale igual, con su aviso. */
  const terminar = useCallback(
    async (m: MotorActuacion) => {
      let final: FinalActuacion
      try {
        const puntuacion = m.puntuacion()
        const empezado = inicio.current
        const guardado = empezado ? await guardarIntento(base, intentoDe(elemento, m, notasMotor.current, puntuacion, empezado)).catch(() => null) : null
        if (guardado) pedirSincronizacion()
        final = { puntuacion, cuentas: recuento(categorias.current.values()), guardado }
      } catch {
        if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: 'otro' }))
        return
      }
      if (montado()) setVista((previa) => ({ ...previa, fase: 'terminado', final }))
    },
    [base, elemento, montado, pedirSincronizacion],
  )

  /** Recoge los resultados nuevos del motor; actualiza la pantalla solo si cambió algo. */
  const recoger = useCallback(() => {
    const m = motor.current
    const instante = actual()?.ahoraS()
    if (!m || instante === undefined || cerrado.current) return
    m.cerrarHasta(instante)
    const notas = notasMotor.current
    m.resultados().forEach((resultado, indice) => {
      const nota = notas[indice]
      if (resultado && nota && !categorias.current.has(nota.i)) categorias.current.set(nota.i, categoriaDe(resultado, m.ritmoPuntuado))
    })
    const pendiente = notas.find((nota) => !categorias.current.has(nota.i))
    const compas = pendiente?.compas ?? notas.at(-1)?.compas ?? 1
    if (m.terminado()) {
      // Una sola vez: el bucle de fotogramas para al salir de `tocando`, y `cerrado` evita un segundo guardado.
      cerrado.current = true
      soltar()
      setVista((previa) => ({ ...previa, fase: 'guardando', compas }))
      void terminar(m)
    } else {
      setVista((previa) => (previa.compas === compas ? previa : { ...previa, compas }))
    }
  }, [actual, soltar, terminar])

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
    inicio.current = null
    cerrado.current = false
    setVista((previa) => ({ ...previa, fase: 'pidiendo', motivo: undefined, compas: 1, final: null }))
    await arrancar({
      alNota: (nota) => motor.current?.oir(nota),
      // Si no se puede leer la calibración, se toca igual sin puntuar el ritmo (R-CAL-4), con su aviso.
      preparar: (captura) => retardoGuardado(base, captura).catch(() => null),
      iniciar: (captura, retardoMs) => {
        const nuevo = crearMotorActuacion(lista, captura.ahoraS(), { grado, retardoMs })
        motor.current = nuevo
        notasMotor.current = nuevo.notas()
        inicio.current = { fecha: new Date(), retardoMs }
        setVista((previa) => ({ ...previa, fase: 'tocando', ritmoPuntuado: nuevo.ritmoPuntuado }))
      },
    })
  }, [arrancar, base, grado, lista])

  /** Para el lienzo, en cada fotograma: dónde va la pista y el resultado de cada nota decidida. */
  const leerPista = useCallback((): EstadoPista | null => {
    const m = motor.current
    if (!m) return null
    const instante = actual()?.ahoraS()
    // Terminada (micrófono ya suelto), la pista se queda en el final de la última nota.
    const ultima = notasMotor.current.at(-1)
    const posicion = instante === undefined ? (ultima ? ultima.inicio + ultima.duracion : 0) : m.posicion(instante)
    return { posicion, esperada: null, categorias: categorias.current }
  }, [actual])

  return { vista, empezar, leerPista }
}
