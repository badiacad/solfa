export type Saludo = 'manana' | 'tarde' | 'noche'

/** Hora (incluida) en que empieza cada saludo, según la costumbre en España. */
const EMPIEZA_TARDE = 14
const EMPIEZA_NOCHE = 21
const EMPIEZA_MANANA = 6

/** Saludo del inicio (maqueta P4: "Buenas tardes") según la hora local. */
export function saludoDeHora(hora: number): Saludo {
  if (hora >= EMPIEZA_MANANA && hora < EMPIEZA_TARDE) return 'manana'
  if (hora >= EMPIEZA_TARDE && hora < EMPIEZA_NOCHE) return 'tarde'
  return 'noche'
}
