import { describe, expect, it } from 'vitest'
import type { ListaNotas, NotaEsperada } from '../data/esquema.ts'
import type { ControlSonido, EstadoSonido } from '../notation/sonido.ts'
import { crearControladorAcompanamiento, relojDeActuacion, relojDePractica, type RelojJuego } from './acompanamiento.ts'
import { crearMotorPractica, PULSOS_PREPARACION } from './motorPractica.ts'

/**
 * Reproductor falso: anota cada orden y, como el de alphaTab, cambia de estado más tarde (cuando el test lo dice con
 * `avisar`). Aquí no se simula el sintetizador: solo se comprueba qué ordena el controlador.
 */
function reproductorFalso() {
  const ordenes: string[] = []
  const control: ControlSonido = {
    alternar: () => ordenes.push('alternar'),
    parar: () => ordenes.push('parar'),
    irAPulso: (pulso) => ordenes.push(`irAPulso ${pulso}`),
    velocidad: (factor) => ordenes.push(`velocidad ${factor}`),
  }
  const controlador = crearControladorAcompanamiento(control)
  const avisar = (estado: EstadoSonido | undefined) => controlador.alCambiarEstado(estado)
  /** Las órdenes dadas desde la última lectura. */
  const nuevas = () => ordenes.splice(0)
  return { controlador, avisar, nuevas }
}

const reloj = (cambios: Partial<RelojJuego> = {}): RelojJuego => ({ pulso: null, avanza: false, velocidad: 1, fin: false, ...cambios })
const ANTES_DE_EMPEZAR = reloj()

/** Lleva el reproductor falso a `parado`, como al abrir la vista: preparar y cancelar el sonar al estar listo. */
function listoYParado() {
  const falso = reproductorFalso()
  falso.avisar('inactivo')
  falso.controlador.actualizar(ANTES_DE_EMPEZAR)
  falso.avisar('cargando')
  falso.controlador.actualizar(ANTES_DE_EMPEZAR)
  falso.avisar('parado')
  falso.nuevas()
  return falso
}

describe('controlador del acompañamiento (V4-D8)', () => {
  it('sin reproductor preparado o con error no ordena nada (se toca en silencio)', () => {
    const { controlador, avisar, nuevas } = reproductorFalso()
    controlador.actualizar(reloj({ pulso: 1, avanza: true }))
    expect(nuevas()).toEqual(['velocidad 1'])

    avisar('error')
    controlador.actualizar(reloj({ pulso: 2, avanza: true }))
    controlador.actualizar(reloj({ pulso: 3, avanza: true, velocidad: 0.5 }))
    expect(nuevas()).toEqual(['velocidad 0.5'])
  })

  it('al abrir la vista se prepara una sola vez y, si aún no toca sonar, cancela el sonar al estar listo', () => {
    const { controlador, avisar, nuevas } = reproductorFalso()
    avisar('inactivo')
    controlador.actualizar(ANTES_DE_EMPEZAR)
    controlador.actualizar(ANTES_DE_EMPEZAR)
    expect(nuevas()).toEqual(['velocidad 1', 'alternar'])

    avisar('cargando')
    controlador.actualizar(ANTES_DE_EMPEZAR)
    controlador.actualizar(ANTES_DE_EMPEZAR)
    avisar('parado')
    controlador.actualizar(ANTES_DE_EMPEZAR)
    expect(nuevas()).toEqual(['parar'])
  })

  it('si al estar listo ya toca sonar, no cancela: suena y se lleva al pulso de la pista al empezar a sonar', () => {
    const { controlador, avisar, nuevas } = reproductorFalso()
    avisar('inactivo')
    controlador.actualizar(ANTES_DE_EMPEZAR)
    avisar('cargando')
    controlador.actualizar(reloj({ pulso: 0.5, avanza: true }))
    expect(nuevas()).toEqual(['velocidad 1', 'alternar'])

    // Como en el flujo real (playerReady), antes de sonar pasa por `parado`: ya toca sonar, y se lleva al pulso y suena.
    avisar('parado')
    controlador.actualizar(reloj({ pulso: 1, avanza: true }))
    controlador.actualizar(reloj({ pulso: 1.1, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 1', 'alternar'])

    avisar('sonando')
    controlador.actualizar(reloj({ pulso: 1.25, avanza: true }))
    controlador.actualizar(reloj({ pulso: 1.5, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 1.25'])
  })

  it('en los pulsos de preparación no suena; arranca en el pulso 0 desde la posición de la pista', () => {
    const { controlador, avisar, nuevas } = listoYParado()
    controlador.actualizar(reloj({ pulso: -PULSOS_PREPARACION, avanza: true }))
    controlador.actualizar(reloj({ pulso: -0.1, avanza: true }))
    expect(nuevas()).toEqual([])

    controlador.actualizar(reloj({ pulso: 0.02, avanza: true }))
    controlador.actualizar(reloj({ pulso: 0.04, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 0.02', 'alternar'])
    avisar('sonando')
    controlador.actualizar(reloj({ pulso: 0.06, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 0.06'])
  })

  it('actuación: avanza sin parar hasta el fin y entonces se para', () => {
    const { controlador, avisar, nuevas } = listoYParado()
    const actuacion = (posicion: number) => relojDeActuacion({ tocando: true, terminada: false, posicion })
    controlador.actualizar(actuacion(0))
    avisar('sonando')
    for (let pulso = 0.1; pulso < 8; pulso += 0.1) controlador.actualizar(actuacion(pulso))
    expect(nuevas()).toEqual(['irAPulso 0', 'alternar', 'irAPulso 0.1'])

    controlador.actualizar(relojDeActuacion({ tocando: false, terminada: true, posicion: 8 }))
    controlador.actualizar(relojDeActuacion({ tocando: false, terminada: true, posicion: 8 }))
    expect(nuevas()).toEqual(['parar'])
    avisar('parado')
    controlador.actualizar(relojDeActuacion({ tocando: false, terminada: true, posicion: 8 }))
    expect(nuevas()).toEqual([])
  })

  it('el fin antes de estar listo no deja que suene, y en inactivo ya no se prepara', () => {
    const cargando = reproductorFalso()
    cargando.avisar('cargando')
    cargando.controlador.actualizar(reloj({ fin: true }))
    expect(cargando.nuevas()).toEqual(['velocidad 1', 'parar'])

    const inactivo = reproductorFalso()
    inactivo.avisar('inactivo')
    inactivo.controlador.actualizar(reloj({ fin: true }))
    expect(inactivo.nuevas()).toEqual(['velocidad 1'])
  })

  it('pausa del jugador: se pausa y, al seguir, vuelve al pulso donde se quedó la pista', () => {
    const { controlador, avisar, nuevas } = listoYParado()
    controlador.actualizar(reloj({ pulso: 1, avanza: true }))
    avisar('sonando')
    controlador.actualizar(reloj({ pulso: 1.1, avanza: true }))
    nuevas()

    controlador.actualizar(reloj({ pulso: 1.2, avanza: false }))
    controlador.actualizar(reloj({ pulso: 1.2, avanza: false }))
    expect(nuevas()).toEqual(['alternar'])
    avisar('parado')
    controlador.actualizar(reloj({ pulso: 1.2, avanza: false }))
    expect(nuevas()).toEqual([])

    controlador.actualizar(reloj({ pulso: 1.2, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 1.2', 'alternar'])
  })

  it('cambio de tempo: cambia la velocidad una vez por cambio, sin saltar de pulso', () => {
    const { controlador, avisar, nuevas } = listoYParado()
    controlador.actualizar(reloj({ pulso: 0, avanza: true, velocidad: 0.8 }))
    avisar('sonando')
    controlador.actualizar(reloj({ pulso: 0.1, avanza: true, velocidad: 0.8 }))
    expect(nuevas()).toEqual(['velocidad 0.8', 'irAPulso 0', 'alternar', 'irAPulso 0.1'])

    controlador.actualizar(reloj({ pulso: 0.2, avanza: true, velocidad: 0.85 }))
    controlador.actualizar(reloj({ pulso: 0.3, avanza: true, velocidad: 0.85 }))
    expect(nuevas()).toEqual(['velocidad 0.85'])
  })

  it('una velocidad no válida no llega al reproductor', () => {
    const { controlador, nuevas } = reproductorFalso()
    controlador.actualizar(reloj({ velocidad: 0 }))
    controlador.actualizar(reloj({ velocidad: Number.NaN }))
    expect(nuevas()).toEqual([])
  })

  it('una pausa pedida que aún no se ha confirmado no impide volver a alinear si la pista sigue', () => {
    const { controlador, avisar, nuevas } = listoYParado()
    controlador.actualizar(reloj({ pulso: 1, avanza: true }))
    avisar('sonando')
    controlador.actualizar(reloj({ pulso: 1.1, avanza: true }))
    nuevas()
    controlador.actualizar(reloj({ pulso: 1.2, avanza: false }))
    controlador.actualizar(reloj({ pulso: 1.3, avanza: true }))
    expect(nuevas()).toEqual(['alternar', 'irAPulso 1.3'])
    // Llega la pausa: vuelve a sonar desde donde va la pista.
    avisar('parado')
    controlador.actualizar(reloj({ pulso: 1.35, avanza: true }))
    expect(nuevas()).toEqual(['irAPulso 1.35', 'alternar'])
  })
})

/** 60 ppm: un pulso por segundo. Notas en los pulsos 0, 1 y 2. */
const NOTAS: NotaEsperada[] = [0, 1, 2].map((i) => ({ i, midi: 64 + i, inicio: i, duracion: 1, compas: 1, cuerda: 1, traste: i }))
const LISTA: ListaNotas = { id: 'prueba', tempo: [{ pulso: 0, ppm: 60 }], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: NOTAS }

describe('práctica con el motor real (R-PRAC-1)', () => {
  it('se pausa mientras la pista espera tu nota y reanuda en el pulso de esa nota al sonar', () => {
    const motor = crearMotorPractica(LISTA, 0, 50)
    const { controlador, avisar, nuevas } = listoYParado()
    const practica = (s: number) =>
      relojDePractica({
        tocando: true,
        terminada: false,
        posicion: motor.posicion(s),
        pausado: motor.pausado(),
        tempoPorcentaje: motor.tempoPorcentaje(),
        inicioEsperada: motor.esperada()?.inicio ?? null,
      })

    // Al 50 %, la preparación (2 pulsos) dura 4 s: en el segundo 4 la pista llega a la 1.ª nota y la espera.
    controlador.actualizar(practica(1))
    controlador.actualizar(practica(3.9))
    expect(nuevas()).toEqual(['velocidad 0.5'])
    controlador.actualizar(practica(4))
    expect(nuevas()).toEqual([])

    // Suena la nota a los 5 s: la pista sigue desde el pulso 0, y el acompañamiento con ella.
    motor.oir({ midi: 64, instanteS: 5 })
    controlador.actualizar(practica(5.5))
    expect(nuevas()).toEqual(['irAPulso 0.25', 'alternar'])
    avisar('sonando')
    controlador.actualizar(practica(6))
    expect(nuevas()).toEqual(['irAPulso 0.5'])

    // A los 7 s la pista llega a la 2.ª nota (pulso 1) y la espera: el acompañamiento se pausa.
    controlador.actualizar(practica(7.5))
    expect(nuevas()).toEqual(['alternar'])
    avisar('parado')
    controlador.actualizar(practica(9))
    expect(nuevas()).toEqual([])

    motor.oir({ midi: 65, instanteS: 9 })
    controlador.actualizar(practica(9))
    expect(nuevas()).toEqual(['irAPulso 1', 'alternar'])
  })
})
