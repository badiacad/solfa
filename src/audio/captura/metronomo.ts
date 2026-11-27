/**
 * Clics del metrónomo en el reloj del AudioContext (R-CAL-3, y más adelante la vista de juego): se programan de
 * antemano y suenan con la precisión del hilo de audio, no con la de los temporizadores de la página.
 */

/** Tono del clic: agudo y corto, fácil de oír sobre la guitarra y de separar de ella. */
export const HZ_CLIC = 1000
export const DURACION_CLIC_S = 0.03
export const VOLUMEN_CLIC = 0.5
/** Tope de clics por llamada: de sobra para una calibración o un ejercicio, y evita crear miles de nodos por un error. */
export const CLICS_MAXIMOS = 512
/** Volumen final de la caída exponencial (no puede llegar a 0). */
const VOLUMEN_MINIMO = 0.001

/** Lo que el metrónomo usa del AudioContext; se inyecta para probarlo sin audio. */
export type ContextoMetronomo = Pick<BaseAudioContext, 'createOscillator' | 'createGain' | 'destination' | 'currentTime'>

/** Para los clics que aún no han sonado. */
export type CancelarClics = () => void

/** Programa un clic en cada instante (s del reloj del AudioContext), que debe estar por llegar. */
export function sonarClics(contexto: ContextoMetronomo, instantesS: readonly number[]): CancelarClics {
  if (instantesS.length > CLICS_MAXIMOS) throw new RangeError(`Demasiados clics: ${instantesS.length}`)
  // Se valida todo antes de programar nada: o suenan todos, o ninguno.
  const invalido = instantesS.find((instante) => !Number.isFinite(instante) || instante < contexto.currentTime)
  if (invalido !== undefined) throw new RangeError(`Instante de clic no válido: ${invalido}`)
  const osciladores = instantesS.map((instante) => {
    const oscilador = contexto.createOscillator()
    const volumen = contexto.createGain()
    oscilador.frequency.value = HZ_CLIC
    volumen.gain.setValueAtTime(VOLUMEN_CLIC, instante)
    volumen.gain.exponentialRampToValueAtTime(VOLUMEN_MINIMO, instante + DURACION_CLIC_S)
    oscilador.connect(volumen).connect(contexto.destination)
    // Al acabar, se sueltan los nodos: un ejercicio largo no los acumula.
    oscilador.onended = () => {
      oscilador.disconnect()
      volumen.disconnect()
    }
    oscilador.start(instante)
    oscilador.stop(instante + DURACION_CLIC_S)
    return oscilador
  })
  return () => {
    // Parar ya un oscilador programado lo silencia; `onended` suelta sus nodos. Algún navegador antiguo no deja
    // llamar a stop() dos veces: ese clic ya estaba parado, así que se ignora.
    for (const oscilador of osciladores) {
      try {
        oscilador.stop()
      } catch {
        // ya parado
      }
    }
  }
}
