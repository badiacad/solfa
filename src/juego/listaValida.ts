import type { ListaNotas } from '../data/esquema.ts'

/**
 * Comprueba que una lista de notas leída de la base se puede tocar y dibujar: tempo y cifra de compás positivos y
 * notas con números válidos. Una lista corrupta se trata como si el ejercicio no existiera (la vista de juego no
 * debe quedarse en bucle ni dibujar números rotos).
 */
export function listaValida(lista: ListaNotas): boolean {
  const positivo = (valor: unknown) => typeof valor === 'number' && Number.isFinite(valor) && valor > 0
  const finito = (valor: unknown) => typeof valor === 'number' && Number.isFinite(valor)
  const compas = lista.compas?.[0]
  return (
    Array.isArray(lista.notas) &&
    lista.notas.length > 0 &&
    positivo(lista.tempo?.[0]?.ppm) &&
    compas !== undefined &&
    Number.isInteger(compas.numerador) &&
    positivo(compas.numerador) &&
    Number.isInteger(compas.denominador) &&
    positivo(compas.denominador) &&
    finito(compas.pulso) &&
    lista.notas.every((nota) => Number.isInteger(nota.midi) && finito(nota.inicio) && positivo(nota.duracion) && Number.isInteger(nota.compas))
  )
}
