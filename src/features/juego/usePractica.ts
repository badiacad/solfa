import { useCallback, useRef, useState } from 'react'
import { ErrorCaptura, type MotivoFallo } from '../../audio/captura/captura.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import type { ListaNotas, NotaEsperada } from '../../data/esquema.ts'
import { guardarIntento } from '../../data/intentos.ts'
import { errorMasRepetido, resumirPractica, type ErrorRepetido, type FalloPractica, type ResumenPractica } from '../../evaluacion/practica.ts'
import { crearMotorPractica, type MotorPractica, type UltimaOida } from '../../juego/motorPractica.ts'
import type { CategoriaResultado } from '../../juego/categoria.ts'
import { crearOyente, type Oyente } from '../../juego/oyente.ts'
import { useCaptura } from '../comun/useCaptura.ts'

export type FasePractica = 'inicio' | 'pidiendo' | 'tocando' | 'guardando' | 'terminado' | 'error'

/** Lo que muestra el resumen de práctica (P8, R-PRAC-4). */
export interface FinalPractica {
  resumen: ResumenPractica
  totalNotas: number
  repetido: ErrorRepetido | null
  duracionMs: number
  /** Tempo con el que se acabó (se puede cambiar mientras se practica). */
  tempoPorcentaje: number
  /** Falso si no se pudo guardar el intento: el resumen sale igual, con su aviso. */
  guardado: boolean
}

/** El fallo tal como se guarda en el detalle del intento: en práctica el ritmo no se exige (R-PRAC-1). */
const RITMO_NO_EXIGIDO = 'noExigido'

/** Lo que la pantalla pinta con React; la posición de la pista la lee el lienzo en cada fotograma (`leerPista`). */
export interface VistaPractica {
  fase: FasePractica
  motivo?: MotivoFallo
  esperada: NotaEsperada | null
  ultimaOida: UltimaOida | null
  tempoPorcentaje: number
  pausado: boolean
  fallos: readonly FalloPractica[]
  final: FinalPractica | null
}

export interface EstadoPista {
  posicion: number
  esperada: number | null
  /** Solo en actuación: resultado de cada nota decidida. */
  categorias?: ReadonlyMap<number, CategoriaResultado>
}

const VISTA_INICIAL: Omit<VistaPractica, 'esperada' | 'tempoPorcentaje'> = { fase: 'inicio', ultimaOida: null, pausado: false, fallos: [], final: null }

function vistaDe(motor: MotorPractica, fase: FasePractica): VistaPractica {
  return {
    final: null,
    fase,
    esperada: motor.esperada(),
    ultimaOida: motor.ultimaOida(),
    tempoPorcentaje: motor.tempoPorcentaje(),
    pausado: motor.pausado(),
    fallos: motor.fallos(),
  }
}

/**
 * Modo práctica de la vista de juego (R-PRAC): micrófono → oyente (aubio + pitchy) → motor, que para la pista en
 * cada nota hasta que suena la correcta. Al terminar se suelta el micrófono.
 */
export function usePractica(elemento: string, lista: ListaNotas, tempoInicial: number) {
  const base = useBase()
  const { abrir, soltar, actual, montado } = useCaptura()
  const motor = useRef<MotorPractica | null>(null)
  const inicio = useRef<Date | null>(null)
  const cerrado = useRef(false)
  const [vista, setVista] = useState<VistaPractica>(() => ({ ...VISTA_INICIAL, tempoPorcentaje: tempoInicial, esperada: lista.notas[0] ?? null }))

  /** Guarda el intento (M4, sin puntuación: R-PRAC-2) y pasa al resumen; si no se puede guardar, sale igual. */
  const terminar = useCallback(
    async (m: MotorPractica) => {
      const fallos = m.fallos()
      const tempoPorcentaje = m.tempoPorcentaje()
      const empezado = inicio.current ?? new Date()
      // Nunca negativa, aunque cambie el reloj del sistema mientras se toca.
      const duracionMs = Math.max(0, Date.now() - empezado.getTime())
      const totalNotas = lista.notas.length
      let final: FinalPractica
      try {
        const resumen = resumirPractica(fallos, totalNotas, tempoPorcentaje)
        const guardado = await guardarIntento(base, {
          elemento,
          instrumento: INSTRUMENTO_ACTUAL,
          modo: 'practica',
          inicio: empezado,
          duracionMs,
          tempoPorcentaje,
          calibracionMs: null,
          notas: fallos.map(({ i, compas, tipo }) => ({ i, compas, tono: tipo, ritmo: RITMO_NO_EXIGIDO })),
        }).then(
          () => true,
          () => false,
        )
        final = { resumen, totalNotas, repetido: errorMasRepetido(fallos), duracionMs, tempoPorcentaje, guardado }
      } catch {
        if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: 'otro' }))
        return
      }
      if (montado()) setVista((previa) => ({ ...previa, fase: 'terminado', final }))
    },
    [base, elemento, lista, montado],
  )

  const actualizar = useCallback(() => {
    const m = motor.current
    if (!m || !montado() || cerrado.current) return
    if (!m.terminado()) {
      setVista(vistaDe(m, 'tocando'))
      return
    }
    // Una sola vez: `cerrado` evita un segundo guardado si llega otra nota mientras se guarda.
    cerrado.current = true
    soltar()
    setVista(vistaDe(m, 'guardando'))
    void terminar(m)
  }, [montado, soltar, terminar])

  const empezar = useCallback(async () => {
    // Un reintento tras un error empieza de cero.
    motor.current = null
    inicio.current = null
    cerrado.current = false
    setVista((previa) => ({ ...previa, fase: 'pidiendo', motivo: undefined }))
    let oyente: Oyente | undefined
    try {
      const captura = await abrir((bloque, inicioS) => {
        try {
          oyente?.anadir(bloque, inicioS)
        } catch {
          // Un bloque roto no puede seguir llegando cada 5 ms: se suelta el micrófono y se avisa.
          oyente = undefined
          soltar()
          if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: 'otro' }))
        }
      })
      if (!captura) return
      const listo = await crearOyente(captura.frecuenciaMuestreo, (nota) => {
        motor.current?.oir(nota)
        actualizar()
      })
      if (!montado()) return
      // La pista arranca cuando ya se puede oír (aubio y pitchy cargados): ninguna nota se pierde en la espera.
      motor.current = crearMotorPractica(lista, captura.ahoraS(), tempoInicial)
      inicio.current = new Date()
      oyente = listo
      actualizar()
    } catch (error) {
      soltar()
      if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' }))
    }
  }, [abrir, lista, actualizar, soltar, montado, tempoInicial])

  const cambiarTempo = useCallback(
    (pasos: number) => {
      const instante = actual()?.ahoraS()
      if (instante === undefined) return
      motor.current?.cambiarTempo(pasos, instante)
      actualizar()
    },
    [actual, actualizar],
  )

  const alternarPausa = useCallback(() => {
    const instante = actual()?.ahoraS()
    const m = motor.current
    if (instante === undefined || !m) return
    if (m.pausado()) m.reanudar(instante)
    else m.pausar(instante)
    actualizar()
  }, [actual, actualizar])

  /** Para el lienzo, en cada fotograma: dónde está la pista y qué nota se espera. */
  const leerPista = useCallback((): EstadoPista | null => {
    const m = motor.current
    const instante = actual()?.ahoraS()
    // Sin micrófono y sin terminar (un error a medias), la pista se queda en reposo.
    if (!m || (instante === undefined && !m.terminado())) return null
    // Terminada (micrófono ya suelto), la pista se queda al final.
    return { posicion: m.posicion(instante ?? Number.POSITIVE_INFINITY), esperada: m.esperada()?.i ?? null }
  }, [actual])

  return { vista, empezar, cambiarTempo, alternarPausa, leerPista }
}
