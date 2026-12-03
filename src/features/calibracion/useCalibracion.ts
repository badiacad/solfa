import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { leerAfinador } from '../../audio/afinador/afinador.ts'
import type { ResultadoCalibracion } from '../../audio/calibracion/calibracion.ts'
import { crearSesionCalibracion, type ProgresoCalibracion } from '../../audio/calibracion/sesion.ts'
import { ErrorCaptura, iniciarCaptura, type AlBloque, type Captura, type MotivoFallo } from '../../audio/captura/captura.ts'
import { crearSeguidorTono } from '../../audio/pitch/seguidor.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import type { BaseSolfa } from '../../data/base.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { guardarCalibracion } from '../../data/calibraciones.ts'
import { idDispositivo, idEquipoAudio } from '../../data/dispositivo.ts'
import { useCaptura } from '../comun/useCaptura.ts'

const AFINACION = AFINACION_ESTANDAR[INSTRUMENTO_ACTUAL] ?? []
/** En la prueba de sonido una cuerda "se oye" si suena a menos de medio semitono de su nota al aire. */
const CENTS_PRUEBA_SONIDO = 50
/** Cada cuánto se refresca el progreso de la calibración en pantalla. */
const REFRESCO_MS = 100

export type EstadoCalibracion =
  | { fase: 'inicio' }
  | { fase: 'pidiendo' }
  | { fase: 'pruebaSonido'; cuerdas: ReadonlySet<number> }
  | { fase: 'calibrando'; progreso: ProgresoCalibracion }
  | { fase: 'resultado'; resultado: ResultadoCalibracion }
  | { fase: 'error'; motivo: MotivoFallo | 'guardar' }

/** Lo que el hook usa de fuera; se inyecta para probarlo sin micrófono ni base. */
export interface DependenciasCalibracion {
  iniciar: (alBloque: AlBloque) => Promise<Captura>
  crearSesion: typeof crearSesionCalibracion
  guardar: (resultado: ResultadoCalibracion, nombreMicrofono: string) => Promise<void>
}

function guardarEnBase(base: BaseSolfa): DependenciasCalibracion['guardar'] {
  return async (resultado, nombreMicrofono) => {
    const [dispositivo, equipo] = await Promise.all([idDispositivo(base), idEquipoAudio(nombreMicrofono)])
    await guardarCalibracion(base, dispositivo, equipo, resultado)
  }
}

/**
 * Prueba de sonido y calibración (P2, S11.1): una sola captura del micrófono. Primero se comprueba que se oye cada
 * cuerda al aire; después, 8 clics con palmadas (R-CAL-3) y, si sale bien, se guarda para este dispositivo y equipo
 * de audio (R-CAL-2). El ciclo del micrófono es el de `useCaptura`; aquí se añaden los clics y el refresco, que
 * también se paran al salir de la pantalla.
 */
export function useCalibracion(dependencias?: Partial<DependenciasCalibracion>) {
  const base = useBase()
  const iniciar = dependencias?.iniciar ?? iniciarCaptura
  const crearSesion = dependencias?.crearSesion ?? crearSesionCalibracion
  const inyectado = dependencias?.guardar
  const guardar = useMemo(() => inyectado ?? guardarEnBase(base), [inyectado, base])

  const [estado, setEstado] = useState<EstadoCalibracion>({ fase: 'inicio' })
  /** A quién van los bloques del micrófono: la prueba de sonido o la calibración. */
  const destino = useRef<AlBloque | null>(null)
  const temporizador = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  /** Para los clics de la calibración en curso, si la hay. */
  const cancelarClics = useRef<(() => void) | null>(null)

  /** Para los clics y el refresco; el micrófono lo suelta `useCaptura`. */
  const pararClicsYRefresco = useCallback(() => {
    cancelarClics.current?.()
    cancelarClics.current = null
    clearInterval(temporizador.current)
    destino.current = null
  }, [])

  // Al salir de la pantalla se paran primero los clics y el refresco y después (efecto de `useCaptura`, declarado
  // más abajo) el micrófono: React limpia los efectos en el orden en que se declaran.
  useEffect(() => {
    return () => pararClicsYRefresco()
  }, [pararClicsYRefresco])

  const { abrir, soltar: soltarMicrofono, actual: capturaActual, montado } = useCaptura(iniciar)
  const soltar = useCallback(() => {
    pararClicsYRefresco()
    soltarMicrofono()
  }, [pararClicsYRefresco, soltarMicrofono])

  const fallar = useCallback(
    (error: unknown) => {
      soltar()
      if (montado()) setEstado({ fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' })
    },
    [montado, soltar],
  )

  /**
   * Abre el micrófono si no lo está: la prueba de sonido y la calibración usan la misma captura. `null` si ya se
   * estaba abriendo o se salió de la pantalla mientras tanto.
   */
  const abrirOReutilizar = useCallback(async (): Promise<Captura | null> => {
    const abierta = capturaActual()
    if (abierta) return abierta
    setEstado({ fase: 'pidiendo' })
    return abrir((bloque, inicioS) => destino.current?.(bloque, inicioS))
  }, [abrir, capturaActual])

  /** Evita dos arranques a la vez (doble clic antes de que el botón se desactive). */
  const enCurso = useRef(false)
  const secuencia = useRef(0)
  const unaVez = useCallback(
    async (accion: () => Promise<void>) => {
      if (enCurso.current) return
      enCurso.current = true
      try {
        await accion()
      } catch (error) {
        fallar(error)
      } finally {
        enCurso.current = false
      }
    },
    [fallar],
  )

  const empezar = useCallback(
    () =>
      unaVez(async () => {
        const nueva = await abrirOReutilizar()
        if (!nueva) return
        let cuerdas: ReadonlySet<number> = new Set()
        const seguidor = crearSeguidorTono(nueva.frecuenciaMuestreo, (tono) => {
          const lectura = tono && leerAfinador(tono.hz, AFINACION)
          if (!lectura || Math.abs(lectura.cents) > CENTS_PRUEBA_SONIDO || cuerdas.has(lectura.cuerda)) return
          cuerdas = new Set(cuerdas).add(lectura.cuerda)
          setEstado({ fase: 'pruebaSonido', cuerdas })
        })
        destino.current = (bloque) => seguidor.anadir(bloque)
        setEstado({ fase: 'pruebaSonido', cuerdas })
      }),
    [unaVez, abrirOReutilizar],
  )

  /** Calibra (también para repetir desde el resultado, cuando el micrófono ya se soltó). */
  const calibrar = useCallback(
    () =>
      unaVez(async () => {
        pararClicsYRefresco()
        // Cada calibración tiene su número: un guardado lento de la anterior no pisa a la nueva.
        const id = ++secuencia.current
        const actual = await abrirOReutilizar()
        if (!actual) return
        const sesion = await crearSesion(actual, actual.frecuenciaMuestreo)
        // Si se salió de la pantalla durante la espera, no se arranca nada.
        if (!montado() || capturaActual() !== actual) return sesion.cancelar()
        cancelarClics.current = sesion.cancelar
        destino.current = (bloque, inicioS) => sesion.anadir(bloque, inicioS)
        setEstado({ fase: 'calibrando', progreso: sesion.progreso() })
        temporizador.current = setInterval(() => {
          const progreso = sesion.progreso()
          if (!progreso.terminada) return setEstado({ fase: 'calibrando', progreso })
          const nombreMicrofono = actual.nombreMicrofono
          // Terminada: se suelta el micrófono enseguida (repetir lo vuelve a abrir).
          soltar()
          const resultado = sesion.resultado()
          const guardado = resultado.valida ? guardar(resultado, nombreMicrofono) : Promise.resolve()
          const vigente = () => montado() && id === secuencia.current
          guardado.then(
            () => vigente() && setEstado({ fase: 'resultado', resultado }),
            () => vigente() && setEstado({ fase: 'error', motivo: 'guardar' }),
          )
        }, REFRESCO_MS)
      }),
    [unaVez, abrirOReutilizar, pararClicsYRefresco, crearSesion, guardar, soltar, montado, capturaActual],
  )

  return { estado, empezar, calibrar }
}
