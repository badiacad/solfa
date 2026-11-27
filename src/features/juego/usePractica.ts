import { useCallback, useRef, useState } from 'react'
import { ErrorCaptura, type MotivoFallo } from '../../audio/captura/captura.ts'
import type { ListaNotas, NotaEsperada } from '../../data/esquema.ts'
import type { FalloPractica } from '../../evaluacion/practica.ts'
import { crearMotorPractica, type MotorPractica, type UltimaOida } from '../../juego/motorPractica.ts'
import type { CategoriaResultado } from '../../juego/categoria.ts'
import { crearOyente, type Oyente } from '../../juego/oyente.ts'
import { useCaptura } from '../comun/useCaptura.ts'

export type FasePractica = 'inicio' | 'pidiendo' | 'tocando' | 'terminado' | 'error'

/** Lo que la pantalla pinta con React; la posición de la pista la lee el lienzo en cada fotograma (`leerPista`). */
export interface VistaPractica {
  fase: FasePractica
  motivo?: MotivoFallo
  esperada: NotaEsperada | null
  ultimaOida: UltimaOida | null
  tempoPorcentaje: number
  pausado: boolean
  fallos: readonly FalloPractica[]
}

export interface EstadoPista {
  posicion: number
  esperada: number | null
  /** Solo en actuación: resultado de cada nota decidida. */
  categorias?: ReadonlyMap<number, CategoriaResultado>
}

const VISTA_INICIAL: Omit<VistaPractica, 'esperada'> = { fase: 'inicio', ultimaOida: null, tempoPorcentaje: 100, pausado: false, fallos: [] }

function vistaDe(motor: MotorPractica, fase: FasePractica): VistaPractica {
  return {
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
export function usePractica(lista: ListaNotas) {
  const { abrir, soltar, actual, montado } = useCaptura()
  const motor = useRef<MotorPractica | null>(null)
  const [vista, setVista] = useState<VistaPractica>(() => ({ ...VISTA_INICIAL, esperada: lista.notas[0] ?? null }))

  const actualizar = useCallback(() => {
    const m = motor.current
    if (!m || !montado()) return
    const fase = m.terminado() ? 'terminado' : 'tocando'
    if (fase === 'terminado') soltar()
    setVista(vistaDe(m, fase))
  }, [montado, soltar])

  const empezar = useCallback(async () => {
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
      motor.current = crearMotorPractica(lista, captura.ahoraS())
      oyente = listo
      actualizar()
    } catch (error) {
      soltar()
      if (montado()) setVista((previa) => ({ ...previa, fase: 'error', motivo: error instanceof ErrorCaptura ? error.motivo : 'otro' }))
    }
  }, [abrir, lista, actualizar, soltar, montado])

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
