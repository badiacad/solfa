import type { ListaNotas } from '../data/esquema.ts'

const SEMITONOS_POR_OCTAVA = 12

/** Posición de una nota en el diapasón, con su altura. */
export interface PosicionNota {
  cuerda: number
  traste: number
  midi: number
}

/**
 * Nombre de una nota a partir de su MIDI y de los 12 nombres del idioma (Do, Do♯… o C, C♯…).
 * Sin octava: en el diagrama de la lección basta el nombre.
 */
export function nombreNota(midi: number, nombres: readonly string[]): string {
  const indice = ((midi % SEMITONOS_POR_OCTAVA) + SEMITONOS_POR_OCTAVA) % SEMITONOS_POR_OCTAVA
  return nombres[indice] ?? String(midi)
}

/** Posiciones distintas que usan los ejercicios de una lección, de grave a agudo (diagrama de P6). */
export function posicionesDeLeccion(listas: readonly ListaNotas[]): PosicionNota[] {
  const vistas = new Map<string, PosicionNota>()
  for (const nota of listas.flatMap((lista) => lista.notas)) {
    if (nota.cuerda === undefined || nota.traste === undefined) continue
    vistas.set(`${nota.cuerda}-${nota.traste}`, { cuerda: nota.cuerda, traste: nota.traste, midi: nota.midi })
  }
  return [...vistas.values()].sort((a, b) => a.midi - b.midi)
}
