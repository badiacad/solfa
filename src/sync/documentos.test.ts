import { describe, expect, it, vi } from 'vitest'
import { MINUTOS_POR_DIA } from '../data/estadisticas.ts'
import { DISPOSITIVOS_MAXIMOS, FILAS_MAXIMAS } from './validar.ts'
import {
  aDocumentos,
  deDocumentos,
  leerDocumentos,
  DOCUMENTOS_MAXIMOS,
  ErrorDocumentos,
  TOPE_BYTES_DOCUMENTO,
  VERSION_DOCUMENTOS,
  tamanoDocumento,
  tamanoFirestore,
  type EstadoSincronizable,
} from './documentos.ts'
import { fusionarPuntosDebiles } from './fusion.ts'

const UUID = '123e4567-e89b-42d3-a456-426614174000'
const OTRO_UUID = '223e4567-e89b-42d3-a456-426614174000'
const FECHA = '2026-12-03T10:00:00.000Z'
const AHORA = new Date('2026-12-03T12:00:00.000Z')

const estado: EstadoSincronizable = {
  ajustes: [{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }],
  progresoElementos: [
    { elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, superadoEn: FECHA, cambiadoEn: FECHA },
    { elemento: 'obra.greensleeves.pno', instrumento: 'pno', mejorPuntuacion: 0, mejoresEstrellas: 0, superado: false, cambiadoEn: FECHA },
  ],
  progresoLecciones: [
    { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'prueba' },
    { leccion: 'baj.g1.l01', instrumento: 'baj', superada: false },
  ],
  estadisticasDia: [
    { fecha: '2026-11-30', dispositivo: UUID, minutos: 10 },
    { fecha: '2026-12-01', dispositivo: UUID, minutos: 12.5 },
    { fecha: '2026-12-02', dispositivo: OTRO_UUID, minutos: 5 },
  ],
  puntosDebiles: {
    [UUID]: [{ id: 'gtr.nota.c2t3', instrumento: 'gtr', tipo: 'nota', elemento: 'c2t3', veces: 3, ultimaVez: FECHA }],
    [OTRO_UUID]: [],
  },
}

const sinAvisos = () => vi.fn()

/** Ejecuta `accion`, espera que falle una sola vez con `ErrorDocumentos` y devuelve el error. */
function capturarError(accion: () => unknown): ErrorDocumentos {
  let capturado: unknown
  try {
    accion()
  } catch (error) {
    capturado = error
  }
  expect(capturado).toBeInstanceOf(ErrorDocumentos)
  return capturado as ErrorDocumentos
}

function generar(propio = UUID, datos: EstadoSincronizable = estado, avisar = sinAvisos()) {
  return { documentos: aDocumentos(datos, propio, avisar), avisar }
}

const bytes = (valor: unknown) => new TextEncoder().encode(JSON.stringify(valor)).length

function leer(documentos: Parameters<typeof deDocumentos>[0], avisar = sinAvisos()) {
  return { estado: deDocumentos(documentos, avisar, AHORA), avisar }
}

describe('aDocumentos', () => {
  it('agrupa por instrumento, mes y dispositivo, sin el campo que da la ruta', () => {
    const documentos = aDocumentos(estado, UUID)
    expect(documentos.usuario).toEqual({ versionEsquema: VERSION_DOCUMENTOS, ajustes: estado.ajustes })
    expect(Object.keys(documentos.progreso).sort()).toEqual(['baj', 'gtr', 'pno'])
    expect(documentos.progreso.gtr.elementos).toHaveLength(1)
    expect(documentos.progreso.gtr.elementos[0]).not.toHaveProperty('instrumento')
    expect(documentos.progreso.baj.lecciones[0]).not.toHaveProperty('instrumento')
    expect(documentos.progreso.baj.elementos).toEqual([])
    expect(Object.keys(documentos.estadisticas).sort()).toEqual(['2026-11', '2026-12'])
    expect(documentos.estadisticas['2026-12'].dias).toHaveLength(2)
    expect(Object.keys(documentos.puntosDebiles)).toEqual([UUID])
  })

  it('solo sube los puntos débiles del dispositivo propio', () => {
    const datos: EstadoSincronizable = {
      ...estado,
      puntosDebiles: { [UUID]: estado.puntosDebiles[UUID], [OTRO_UUID]: estado.puntosDebiles[UUID] },
    }
    expect(Object.keys(aDocumentos(datos, UUID, sinAvisos()).puntosDebiles)).toEqual([UUID])
    expect(Object.keys(aDocumentos(datos, OTRO_UUID, sinAvisos()).puntosDebiles)).toEqual([OTRO_UUID])
  })

  it('avisa y no sube puntos débiles si el dispositivo propio no es un UUID', () => {
    const { documentos, avisar } = generar('no-uuid')
    expect(Object.keys(documentos.puntosDebiles)).toEqual([])
    expect(avisar).toHaveBeenCalledWith('documento puntosDebiles', 1)
  })

  it('omite y avisa de las claves que no pasarían la lectura', () => {
    const datos: EstadoSincronizable = {
      ...estado,
      progresoElementos: [{ ...estado.progresoElementos[0], instrumento: 'arpa' as never }, estado.progresoElementos[0]],
      progresoLecciones: [],
      estadisticasDia: [
        { fecha: '2026-13-01', dispositivo: UUID, minutos: 3 },
        { fecha: 'basura', dispositivo: UUID, minutos: 3 },
        { fecha: '2026-12-01', dispositivo: UUID, minutos: 3 },
      ],
    }
    const { documentos, avisar } = generar(UUID, datos)
    expect(Object.keys(documentos.progreso)).toEqual(['gtr'])
    expect(Object.keys(documentos.estadisticas)).toEqual(['2026-12'])
    expect(avisar).toHaveBeenCalledWith('progresoElementos', 1)
    expect(avisar).toHaveBeenCalledWith('documento estadisticas', 2)
  })

  it('omite con aviso las filas que la lectura rechazaría y no aparecen a la vuelta', () => {
    const datos: EstadoSincronizable = {
      ...estado,
      ajustes: [...estado.ajustes, { clave: 'tema', valor: 'rosa', cambiadoEn: FECHA }],
      progresoLecciones: [...estado.progresoLecciones, { leccion: 'nada', instrumento: 'gtr', superada: false }],
      puntosDebiles: { [UUID]: [...estado.puntosDebiles[UUID], { ...estado.puntosDebiles[UUID][0], veces: 2 }] },
    }
    const avisar = sinAvisos()
    const documentos = aDocumentos(datos, UUID, avisar, AHORA)
    expect(avisar).toHaveBeenCalledWith('ajustes', 1)
    expect(avisar).toHaveBeenCalledWith('progresoLecciones', 1)
    expect(avisar).toHaveBeenCalledWith('puntosDebiles (ids repetidos)', 1)
    const vuelta = deDocumentos(JSON.parse(JSON.stringify(documentos)), sinAvisos(), AHORA)
    expect(vuelta.ajustes).toEqual(estado.ajustes)
    expect(vuelta.progresoLecciones).toEqual(estado.progresoLecciones)
    expect(vuelta.puntosDebiles[UUID]).toEqual(estado.puntosDebiles[UUID])
  })

  it('dos filas válidas con el mismo id: escritura y lectura se quedan con una', () => {
    const base = estado.puntosDebiles[UUID][0]
    const repetida = { ...base, veces: 5, ultimaVez: '2026-12-03T11:00:00.000Z' }
    const datos = { ...estado, puntosDebiles: { [UUID]: [base, repetida] } }
    const { documentos } = generar(UUID, datos)
    expect(documentos.puntosDebiles[UUID].puntos).toEqual([repetida])
    const vuelta = deDocumentos(JSON.parse(JSON.stringify(documentos)), sinAvisos(), AHORA)
    expect(vuelta.puntosDebiles[UUID]).toEqual([repetida])
    const leido = deDocumentos({ puntosDebiles: { [UUID]: { puntos: [base, repetida] } } }, sinAvisos(), AHORA)
    expect(leido.puntosDebiles[UUID]).toBeUndefined()
  })

  it('más de FILAS_MAXIMAS puntos débiles propios lanza DEMASIADAS_FILAS', () => {
    const base = estado.puntosDebiles[UUID][0]
    const filas = Array.from({ length: FILAS_MAXIMAS + 1 }, () => base)
    const error = capturarError(() => generar(UUID, { ...estado, puntosDebiles: { [UUID]: filas } }))
    expect(error.codigo).toBe('DEMASIADAS_FILAS')
  })

  it('una fecha que no es texto no aborta la escritura: se omite con aviso', () => {
    const datos = {
      ...estado,
      estadisticasDia: [...estado.estadisticasDia, { fecha: 20261201, dispositivo: UUID, minutos: 3 } as never],
    }
    const { documentos, avisar } = generar(UUID, datos)
    expect(Object.keys(documentos.estadisticas)).toEqual(['2026-11', '2026-12'])
    expect(avisar).toHaveBeenCalledWith('documento estadisticas', 1)
  })

  it('escribe siempre el documento propio, con puntos [] si el estado no tiene su clave', () => {
    const { documentos } = generar(OTRO_UUID, { ...estado, puntosDebiles: { [UUID]: estado.puntosDebiles[UUID] } })
    expect(Object.keys(documentos.puntosDebiles)).toEqual([OTRO_UUID])
    expect(documentos.puntosDebiles[OTRO_UUID]).toEqual({ puntos: [] })
  })

  it('con más de DOCUMENTOS_MAXIMOS meses sube los más recientes y avisa del resto', () => {
    const dias = Array.from({ length: DOCUMENTOS_MAXIMOS + 3 }, (_, i) => {
      const mesN = 2025 * 12 + i
      const mes = `${Math.floor(mesN / 12)}-${String((mesN % 12) + 1).padStart(2, '0')}`
      return { fecha: `${mes}-01`, dispositivo: UUID, minutos: 1 }
    })
    const avisar = sinAvisos()
    const documentos = aDocumentos({ ...estado, estadisticasDia: dias }, UUID, avisar, new Date('2040-01-01T00:00:00.000Z'))
    const meses = Object.keys(documentos.estadisticas)
    expect(meses).toHaveLength(DOCUMENTOS_MAXIMOS)
    expect(meses).not.toContain('2025-01')
    expect(meses).toContain(dias[dias.length - 1].fecha.slice(0, 7))
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('solo los más recientes'), 3)
  })

  it('crea los mapas sin prototipo', () => {
    const { documentos } = generar()
    for (const mapa of [documentos.progreso, documentos.estadisticas, documentos.puntosDebiles]) {
      expect(Object.getPrototypeOf(mapa)).toBeNull()
    }
  })

  it('omite las filas con minutos NaN o infinitos y acota los negativos a 0', () => {
    const dia = (fecha: string, minutos: number) => ({ fecha, dispositivo: UUID, minutos })
    const { documentos, avisar } = generar(UUID, {
      ...estado,
      estadisticasDia: [dia('2026-12-01', Number.NaN), dia('2026-12-02', Number.POSITIVE_INFINITY), dia('2026-12-03', -4), dia('2026-12-04', 7)],
    })
    expect(documentos.estadisticas['2026-12'].dias.map((d) => d.minutos)).toEqual([0, 7])
    expect(avisar).toHaveBeenCalledWith('estadisticasDia', 2)
  })

  it('solo sube las tablas permitidas y los campos del esquema', () => {
    const conExtras = {
      ...estado,
      intentos: [{ id: 'x' }],
      progresoElementos: [{ ...estado.progresoElementos[1], secreto: 'x' }],
    } as unknown as EstadoSincronizable
    const texto = JSON.stringify(aDocumentos(conExtras, UUID))
    expect(texto).not.toContain('intentos')
    expect(texto).not.toContain('secreto')
    expect(texto).not.toContain('undefined')
  })

  it('acota los minutos al tope diario', () => {
    const documentos = generar(UUID, { ...estado, estadisticasDia: [{ fecha: '2026-12-01', dispositivo: UUID, minutos: 5000 }] }).documentos
    expect(documentos.estadisticas['2026-12'].dias[0].minutos).toBe(MINUTOS_POR_DIA)
  })

  it('con el estado vacío solo genera el documento de usuario', () => {
    const documentos = generar(UUID, { ajustes: [], progresoElementos: [], progresoLecciones: [], estadisticasDia: [], puntosDebiles: {} }).documentos
    expect(documentos.progreso).toEqual({})
    expect(documentos.estadisticas).toEqual({})
    expect(documentos.usuario.ajustes).toEqual([])
  })

  // Filas distintas y del mismo ancho: la escritura deduplica por id.
  const filaPunto = (i: number) => {
    // c10t10..c99t99 (8100 filas de ancho fijo) y después c1t10..c9t99 (810 más): 8910 filas distintas, bastantes para pasar del tope
    const resto = i - 8100
    const elemento = i < 8100 ? `c${10 + Math.floor(i / 90)}t${10 + (i % 90)}` : `c${1 + Math.floor(resto / 90)}t${10 + (resto % 90)}`
    return { ...estado.puntosDebiles[UUID][0], id: `gtr.nota.${elemento}`, elemento }
  }

  // Cada caso repite `n` filas válidas idénticas: el tamaño crece de forma lineal y se busca el último `n` que cabe.
  type Documentos = ReturnType<typeof aDocumentos>
  const CASOS_TOPE: [string, (filas: number) => EstadoSincronizable, (d: Documentos) => unknown, string][] = [
    ['usuario', (n) => ({ ...estado, ajustes: Array.from({ length: n }, () => estado.ajustes[0]) }), (d) => d.usuario, 'usuario'],
    ['progreso', (n) => ({ ...estado, progresoElementos: Array.from({ length: n }, () => estado.progresoElementos[0]), progresoLecciones: [] }), (d) => d.progreso.gtr, 'progreso/gtr'],
    ['estadisticas', (n) => ({ ...estado, estadisticasDia: Array.from({ length: n }, () => estado.estadisticasDia[1]) }), (d) => d.estadisticas['2026-12'], 'estadisticas/2026-12'],
    ['puntosDebiles', (n) => ({ ...estado, puntosDebiles: { [UUID]: Array.from({ length: n }, (_, i) => filaPunto(i)) } }), (d) => d.puntosDebiles[UUID], `puntosDebiles/${UUID}`],
  ]

  const generarConAhora = (datos: EstadoSincronizable) => aDocumentos(datos, UUID, sinAvisos(), AHORA)

  it.each(CASOS_TOPE)('en %s acepta el último tamaño que cabe y rechaza la fila siguiente', (tipo, construir, documentoDe, ruta) => {
    const medir = (filas: number) =>
      tamanoDocumento(ruta, documentoDe(aDocumentos(construir(filas), UUID, sinAvisos(), AHORA, undefined, { excedidos: new Set() })))
    const una = medir(1)
    const porFila = medir(2) - una
    // Estimación lineal, afinada fila a fila (el ancho de las filas no es exactamente constante).
    let cabe = 1 + Math.floor((TOPE_BYTES_DOCUMENTO - una) / porFila)
    while (medir(cabe) > TOPE_BYTES_DOCUMENTO) cabe -= 1
    while (medir(cabe + 1) <= TOPE_BYTES_DOCUMENTO) cabe += 1
    expect(medir(cabe)).toBeLessThanOrEqual(TOPE_BYTES_DOCUMENTO)

    const error = capturarError(() => generarConAhora(construir(cabe + 1)))
    expect(error.codigo).toBe('DOCUMENTO_DEMASIADO_GRANDE')
    expect(error.message).toContain(tipo)
  })
})

describe('deDocumentos', () => {
  it('ida y vuelta sin pérdidas', () => {
    const { estado: vuelta, avisar } = leer(JSON.parse(JSON.stringify(aDocumentos(estado, UUID))))
    expect(vuelta.ajustes).toEqual(estado.ajustes)
    expect(vuelta.progresoElementos).toEqual(estado.progresoElementos)
    expect(vuelta.progresoLecciones).toEqual(estado.progresoLecciones)
    expect(vuelta.estadisticasDia).toEqual(estado.estadisticasDia)
    expect({ ...vuelta.puntosDebiles }).toEqual({ [UUID]: estado.puntosDebiles[UUID] })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('sin documentos devuelve un estado vacío sin avisar', () => {
    const { estado: vacio, avisar } = leer({})
    expect(vacio).toEqual({ ajustes: [], progresoElementos: [], progresoLecciones: [], estadisticasDia: [], puntosDebiles: {} })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('descarta las filas de otro instrumento en la ruta equivocada', () => {
    const documentos = aDocumentos(estado, UUID)
    const { estado: vuelta, avisar } = leer({
      ...documentos,
      progreso: {
        // el elemento y la lección son de gtr, pero están bajo baj
        baj: { elementos: [{ ...documentos.progreso.gtr.elementos[0] }], lecciones: [{ ...documentos.progreso.gtr.lecciones[0] }] },
        // una fila que declara otro instrumento
        pno: { elementos: [{ ...documentos.progreso.pno.elementos[0], instrumento: 'gtr' }], lecciones: [] },
      },
    })
    expect(vuelta.progresoElementos).toEqual([])
    expect(vuelta.progresoLecciones).toEqual([])
    expect(avisar).toHaveBeenCalled()
  })

  it('descarta las estadísticas de otro mes', () => {
    const documentos = aDocumentos(estado, UUID)
    const { estado: vuelta, avisar } = leer({ estadisticas: { '2026-11': documentos.estadisticas['2026-12'] } })
    expect(vuelta.estadisticasDia).toEqual([])
    expect(avisar).toHaveBeenCalledWith('estadisticasDia (fuera de su mes)', 2)
  })

  it.each(['2026-13', 'diciembre', '2026-1', '__proto__'])('ignora el documento de estadísticas con la ruta %s', (ruta) => {
    const { estado: vuelta, avisar } = leer({ estadisticas: { [ruta]: { dias: estado.estadisticasDia } } })
    expect(vuelta.estadisticasDia).toEqual([])
    expect(avisar).toHaveBeenCalledWith('documento estadisticas', 1)
  })

  it('descarta los puntos débiles de un dispositivo que no es un UUID', () => {
    const { estado: vuelta, avisar } = leer({ puntosDebiles: { 'no-uuid': { puntos: estado.puntosDebiles[UUID] } } })
    expect(Object.keys(vuelta.puntosDebiles)).toEqual([])
    expect(avisar).toHaveBeenCalled()
  })

  const VACIO = { ajustes: [], progresoElementos: [], progresoLecciones: [], estadisticasDia: [], puntosDebiles: {} }

  it.each([null, 5, 'texto', [], true])('un documento con forma inválida (%j) cuenta como no traído y avisa de su tipo', (basura) => {
    const { estado: vuelta, avisar } = leer({
      usuario: basura,
      progreso: { gtr: basura },
      estadisticas: { '2026-12': basura },
      puntosDebiles: { [UUID]: basura },
    })
    expect(vuelta).toEqual(VACIO)
    expect(avisar.mock.calls.map(([nombre]) => nombre).sort()).toEqual([
      'documento estadisticas',
      'documento progreso',
      'documento puntosDebiles',
      'documento usuario',
    ])
  })

  it.each([
    ['{}', {}],
    ['puntos que no es una lista', { puntos: 'texto' }],
    ['puntos nulo', { puntos: null }],
  ])('puntosDebiles con %s no cuenta como vacío: se omite la clave', (_nombre, doc) => {
    const { estado: vuelta, avisar } = leer({
      puntosDebiles: { [UUID]: doc, [OTRO_UUID]: { puntos: estado.puntosDebiles[UUID] } },
    })
    expect(Object.keys(vuelta.puntosDebiles)).toEqual([OTRO_UUID])
    expect(avisar).toHaveBeenCalledWith('documento puntosDebiles', 1)
  })

  it('puntosDebiles { [UUID]: {} } no trae esa clave, así que no puede borrar nada al fusionar', () => {
    const { estado: vuelta } = leer({ puntosDebiles: { [UUID]: {} } })
    expect(UUID in vuelta.puntosDebiles).toBe(false)
  })

  it.each([
    ['progreso sin lecciones', { progreso: { gtr: { elementos: [] } } }, 'documento progreso'],
    ['progreso con elementos que no es lista', { progreso: { gtr: { elementos: {}, lecciones: [] } } }, 'documento progreso'],
    ['progreso vacío', { progreso: { gtr: {} } }, 'documento progreso'],
    ['estadisticas sin dias', { estadisticas: { '2026-12': {} } }, 'documento estadisticas'],
    ['estadisticas con dias que no es lista', { estadisticas: { '2026-12': { dias: 'x' } } }, 'documento estadisticas'],
  ])('%s se omite y se avisa', (_nombre, documentos, aviso) => {
    const { estado: vuelta, avisar } = leer(documentos)
    expect(vuelta).toEqual(VACIO)
    expect(avisar).toHaveBeenCalledWith(aviso, 1)
  })

  it('descarta pronto el documento de progreso de un instrumento desconocido', () => {
    const documentos = aDocumentos(estado, UUID, sinAvisos())
    const { estado: vuelta, avisar } = leer({ progreso: { arpa: documentos.progreso.gtr, gtr: documentos.progreso.gtr } })
    expect(vuelta.progresoElementos.map((f) => f.instrumento)).toEqual(['gtr'])
    expect(avisar).toHaveBeenCalledWith('documento progreso', 1)
  })

  const mes = (i: number) => `${2000 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
  const documentoVacio = { dias: [], puntos: [], elementos: [], lecciones: [] }

  it.each(['progreso', 'puntosDebiles'] as const)('rechaza un mapa de %s con más de DOCUMENTOS_MAXIMOS documentos', (tipo) => {
    const mapa = Object.fromEntries(Array.from({ length: DOCUMENTOS_MAXIMOS + 1 }, (_, i) => [mes(i), documentoVacio]))
    const { estado: vuelta, avisar } = leer({ [tipo]: mapa })
    expect(vuelta).toEqual(VACIO)
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('descartado entero'), DOCUMENTOS_MAXIMOS + 1)
  })

  it('estadisticas con más de DOCUMENTOS_MAXIMOS meses conserva los 120 más recientes y avisa', () => {
    const dia = (i: number) => {
      const mesN = 2025 * 12 + i
      const mes = `${Math.floor(mesN / 12)}-${String((mesN % 12) + 1).padStart(2, '0')}`
      return [mes, { dias: [{ fecha: `${mes}-01`, dispositivo: UUID, minutos: 1 }] }] as const
    }
    const mapa = Object.fromEntries(Array.from({ length: DOCUMENTOS_MAXIMOS + 2 }, (_, i) => dia(i)))
    const avisar = sinAvisos()
    const vuelta = deDocumentos({ estadisticas: mapa }, avisar, new Date('2040-01-01T00:00:00.000Z'))
    expect(vuelta.estadisticasDia).toHaveLength(DOCUMENTOS_MAXIMOS)
    expect(vuelta.estadisticasDia.map((d) => d.fecha)).not.toContain('2025-01-01')
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('solo los más recientes'), 2)
  })

  it('con DOCUMENTOS_MAXIMOS documentos exactos no rechaza el mapa', () => {
    const mapa = Object.fromEntries(Array.from({ length: DOCUMENTOS_MAXIMOS }, (_, i) => [mes(i), documentoVacio]))
    const { avisar } = leer({ estadisticas: mapa })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('no avisa con el contenido de lo descartado', () => {
    const { avisar } = leer({
      usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: [{ clave: 'SECRETO', valor: 'SECRETO', cambiadoEn: 'SECRETO' }] },
      progreso: { SECRETO: { elementos: [{ elemento: 'SECRETO' }], lecciones: 'SECRETO' } },
    })
    expect(JSON.stringify(avisar.mock.calls)).not.toContain('SECRETO')
  })

  it('rechaza un documento de usuario con otra versión del esquema', () => {
    const { estado: vuelta, avisar } = leer({ usuario: { versionEsquema: VERSION_DOCUMENTOS + 1, ajustes: estado.ajustes } })
    expect(vuelta.ajustes).toEqual([])
    expect(avisar).toHaveBeenCalledWith('documento usuario', 1)
  })

  it('descarta las filas inválidas y conserva las buenas', () => {
    const { estado: vuelta, avisar } = leer({
      usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: [...estado.ajustes, { clave: 'tema', valor: 'rosa', cambiadoEn: FECHA }, null] },
      estadisticas: { '2026-12': { dias: [{ fecha: '2026-12-01', dispositivo: UUID, minutos: MINUTOS_POR_DIA + 1 }, { fecha: '2026-12-02', dispositivo: UUID, minutos: 3 }] } },
    })
    expect(vuelta.ajustes).toEqual(estado.ajustes)
    expect(vuelta.estadisticasDia).toEqual([{ fecha: '2026-12-02', dispositivo: UUID, minutos: 3 }])
    expect(avisar).toHaveBeenCalledWith('ajustes', 2)
    expect(avisar).toHaveBeenCalledWith('estadisticasDia', 1)
  })

  it('un id peligroso o que no es UUID no tumba a los demás dispositivos', () => {
    const peligroso = JSON.parse(`{"constructor": {"puntos": []}, "prototype": {"puntos": []}, "${OTRO_UUID}": {"puntos": []}}`)
    const avisar = sinAvisos()
    const { estado: vuelta } = leer({ puntosDebiles: { ...peligroso, [UUID]: { puntos: estado.puntosDebiles[UUID] } } }, avisar)
    expect(Object.keys(vuelta.puntosDebiles).sort()).toEqual([UUID, OTRO_UUID].sort())
    expect(avisar).toHaveBeenCalledWith('documento puntosDebiles', 1)
  })

  it('filas inválidas o lista por encima del tope no borran nada al fusionar; puntos [] sí vacía', () => {
    const local = { [OTRO_UUID]: estado.puntosDebiles[UUID] }
    const masDelTope = Array.from({ length: FILAS_MAXIMAS + 1 }, () => estado.puntosDebiles[UUID][0])
    for (const puntos of [[{}], masDelTope]) {
      const avisar = sinAvisos()
      const { estado: vuelta } = leer({ puntosDebiles: { [OTRO_UUID]: { puntos } } }, avisar)
      expect(OTRO_UUID in vuelta.puntosDebiles).toBe(false)
      expect(avisar).toHaveBeenCalledWith('documento puntosDebiles', 1)
      expect(fusionarPuntosDebiles(local, vuelta.puntosDebiles, UUID)[OTRO_UUID]).toEqual(estado.puntosDebiles[UUID])
    }
    const { estado: vacio } = leer({ puntosDebiles: { [OTRO_UUID]: { puntos: [] } } })
    expect(fusionarPuntosDebiles(local, vacio.puntosDebiles, UUID)[OTRO_UUID]).toEqual([])
  })

  it('un documento de usuario cuyos ajustes no son una lista avisa y devuelve []', () => {
    const { estado: vuelta, avisar } = leer({ usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: 'basura' } })
    expect(vuelta.ajustes).toEqual([])
    expect(avisar).toHaveBeenCalledWith('documento usuario', 1)
  })

  it('no se contamina con claves peligrosas del documento', () => {
    const peligroso = JSON.parse('{"__proto__": {"puntos": []}, "constructor": {"puntos": []}}')
    const { estado: vuelta } = leer({ puntosDebiles: peligroso })
    expect(Object.keys(vuelta.puntosDebiles)).toEqual([])
    expect(({} as Record<string, unknown>).puntos).toBeUndefined()
  })
})

describe('leerDocumentos: filas crudas no entendidas', () => {
  const lectura = (documentos: Parameters<typeof deDocumentos>[0], avisar = sinAvisos()) => leerDocumentos(documentos, avisar, AHORA)
  const leccionValida = { leccion: 'gtr.g1.l01', superada: true, superadaEn: FECHA }
  const punto = { id: 'gtr.nota.c2t3', instrumento: 'gtr', tipo: 'nota', elemento: 'c2t3', veces: 3, ultimaVez: FECHA }

  it('con documentos limpios no hay crudas y el estado coincide con deDocumentos', () => {
    const { documentos } = generar()
    const resultado = lectura(documentos)

    expect(resultado.crudas.size).toBe(0)
    expect(resultado.estado).toEqual(deDocumentos(documentos, sinAvisos(), AHORA))
  })

  it('reúne las filas inválidas y las de claves desconocidas de cada tipo de documento, sin aceptarlas', () => {
    const invalidaAjuste = { clave: 'tema', valor: 'rosa', cambiadoEn: FECHA }
    const conExtra = { ...leccionValida, nueva: 1 }
    const diaConExtra = { fecha: '2026-12-01', dispositivo: UUID, minutos: 3, notas: 'x' }
    const diaMalo = { fecha: '2026-12-02', dispositivo: UUID, minutos: MINUTOS_POR_DIA + 1 }
    const diaOtroMes = { fecha: '2026-11-02', dispositivo: UUID, minutos: 3 }
    const avisar = sinAvisos()
    const resultado = lectura(
      {
        usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: [{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }, invalidaAjuste, 5] },
        progreso: { gtr: { elementos: [], lecciones: [leccionValida, conExtra, { leccion: 1 }] } },
        estadisticas: { '2026-12': { dias: [{ fecha: '2026-12-03', dispositivo: UUID, minutos: 1 }, diaConExtra, diaMalo, diaOtroMes] } },
        puntosDebiles: { [UUID]: { puntos: [punto, { ...punto, extra: true }, { id: 1 }] } },
      },
      avisar,
    )

    expect(resultado.crudas.get('usuario')).toEqual([invalidaAjuste, 5])
    expect(resultado.crudas.get('progreso/gtr/lecciones')).toEqual([conExtra, { leccion: 1 }])
    expect(resultado.crudas.has('progreso/gtr/elementos')).toBe(false)
    expect(resultado.crudas.get('estadisticas/2026-12')).toEqual([diaConExtra, diaMalo, diaOtroMes])
    expect(resultado.crudas.get(`puntosDebiles/${UUID}`)).toEqual([{ ...punto, extra: true }, { id: 1 }])
    expect(resultado.estado.ajustes.map((a) => a.valor)).toEqual(['oscuro'])
    expect(resultado.estado.progresoLecciones.map((l) => l.leccion)).toEqual(['gtr.g1.l01'])
    expect(resultado.estado.estadisticasDia).toEqual([{ fecha: '2026-12-03', dispositivo: UUID, minutos: 1 }])
    expect(UUID in resultado.estado.puntosDebiles).toBe(false)
    expect(avisar).toHaveBeenCalledWith('progresoLecciones (campos desconocidos)', 1)
  })

  it('marca como intocables los documentos de forma no entendida y no los de forma válida ni el propio de puntos débiles', () => {
    const masDelTope = Array.from({ length: FILAS_MAXIMAS + 1 }, () => leccionValida)
    const resultado = lectura({
      usuario: { versionEsquema: VERSION_DOCUMENTOS + 1, ajustes: [] },
      progreso: { gtr: { elementos: {}, lecciones: [] }, pno: { elementos: [], lecciones: masDelTope }, baj: { elementos: [], lecciones: [] } },
      estadisticas: { '2026-12': { dias: 'x' }, '2026-11': { dias: [] } },
      puntosDebiles: { [UUID]: { puntos: 'x' } },
    })

    expect([...resultado.intocables].sort()).toEqual(['estadisticas/2026-12', 'progreso/gtr', 'progreso/pno', 'usuario'])
  })

  it('un mapa por encima de DOCUMENTOS_MAXIMOS deja intocables todos sus documentos', () => {
    const progreso = Object.fromEntries(Array.from({ length: DOCUMENTOS_MAXIMOS + 1 }, (_, i) => [`i${i}`, { elementos: [], lecciones: [] }]))
    const resultado = lectura({ progreso })

    expect(resultado.intocables.size).toBe(DOCUMENTOS_MAXIMOS + 1)
    expect(resultado.intocables.has('progreso/i0')).toBe(true)
  })

  it('un documento ajeno con una fila de claves desconocidas cuenta como no traído, pero sin filas malas queda', () => {
    const resultado = lectura({
      puntosDebiles: { [UUID]: { puntos: [{ ...punto, extra: true }] }, [OTRO_UUID]: { puntos: [punto] } },
    })

    expect(Object.keys(resultado.estado.puntosDebiles)).toEqual([OTRO_UUID])
    expect(resultado.crudas.get(`puntosDebiles/${UUID}`)).toEqual([{ ...punto, extra: true }])
  })

  it('conserva tal cual lo que no es un objeto plano o trae claves peligrosas, sin fusionarlo ni llevarlo al estado', () => {
    const peligrosa = JSON.parse('{"__proto__": {"x": 1}, "leccion": "gtr.g1.l01"}')
    const constructor = JSON.parse('{"constructor": 1}')
    const resultado = lectura({
      progreso: { gtr: { elementos: [], lecciones: [peligrosa, [1], 'x', null, 7, constructor] } },
    })

    expect(resultado.crudas.get('progreso/gtr/lecciones')).toEqual([peligrosa, [1], 'x', null, 7, constructor])
    expect(resultado.estado.progresoLecciones).toEqual([])
  })

  it('las filas que no son objetos vuelven a salir al reescribir el documento', () => {
    const { crudas } = lectura({ usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: [null, 'x', 7] } })

    expect(crudas.get('usuario')).toEqual([null, 'x', 7])
    expect(aDocumentos({ ...estado, ajustes: [] }, UUID, sinAvisos(), AHORA, crudas).usuario.ajustes).toEqual([null, 'x', 7])
  })

  it('guarda los campos de primer nivel desconocidos de cada documento, sin las claves prohibidas', () => {
    const peligroso = JSON.parse('{"versionEsquema": 1, "ajustes": [], "futuro": {"a": 1}, "__proto__": {"x": 1}}')
    const resultado = lectura({
      usuario: peligroso,
      progreso: { gtr: { elementos: [], lecciones: [], nuevo: 1 }, pno: { elementos: [], lecciones: [] } },
      estadisticas: { '2026-12': { dias: [], notas: 'x' } },
      puntosDebiles: { [UUID]: { puntos: [], etiqueta: 'y' } },
    })

    expect(Object.fromEntries(resultado.extras)).toEqual({
      usuario: { futuro: { a: 1 } },
      'progreso/gtr': { nuevo: 1 },
      'estadisticas/2026-12': { notas: 'x' },
      [`puntosDebiles/${UUID}`]: { etiqueta: 'y' },
    })
  })

  it('no guarda campos desconocidos de un documento que no se entiende', () => {
    const resultado = lectura({ progreso: { gtr: { elementos: 'x', lecciones: [], nuevo: 1 } } })

    expect(resultado.extras.size).toBe(0)
  })

  it('una fila de otro instrumento dentro de un documento de progreso se conserva cruda', () => {
    const ajena = { leccion: 'baj.g1.l01', instrumento: 'baj', superada: false }
    const resultado = lectura({ progreso: { gtr: { elementos: [], lecciones: [leccionValida, ajena] } } })

    expect(resultado.crudas.get('progreso/gtr/lecciones')).toEqual([ajena])
    expect(resultado.estado.progresoLecciones).toHaveLength(1)
  })

  it('un documento con forma inválida cuenta como no traído y no deja filas crudas', () => {
    const resultado = lectura({
      usuario: { versionEsquema: 99, ajustes: [{ clave: 'x' }] },
      progreso: { baj: 'no es un documento', gtr: { elementos: 'no', lecciones: [] } },
      estadisticas: { 'no-mes': { dias: [] } },
    })

    expect(resultado.crudas.size).toBe(0)
    expect(resultado.estado.ajustes).toEqual([])
  })

  it('un mapa de documentos que pasa del tope se descarta entero', () => {
    const progreso: Record<string, unknown> = {}
    for (let i = 0; i <= DOCUMENTOS_MAXIMOS; i += 1) progreso[`i${i}`] = { elementos: [], lecciones: [{ x: 1 }] }

    const resultado = lectura({ progreso })

    expect(resultado.crudas.size).toBe(0)
    expect(resultado.estado.progresoLecciones).toEqual([])
  })

  it('una lista por encima de FILAS_MAXIMAS se descarta entera sin crudas', () => {
    const resultado = lectura({ usuario: { versionEsquema: VERSION_DOCUMENTOS, ajustes: new Array(FILAS_MAXIMAS + 1).fill({ x: 1 }) } })

    expect(resultado.crudas.size).toBe(0)
  })
})

describe('aDocumentos con filas crudas', () => {
  const cruda = { clave: 'futuro', valor: { a: 1 }, cambiadoEn: FECHA, extra: true }

  it('añade las crudas tal cual a las filas válidas de cada documento', () => {
    const crudas = new Map([
      ['usuario', [cruda]],
      ['progreso/gtr/elementos', [{ elemento: 'gtr.g1.e99', futuro: 1 }]],
      ['progreso/gtr/lecciones', [{ leccion: 'gtr.g1.l99', futuro: 1 }]],
      ['estadisticas/2026-12', [{ fecha: '2026-12-09', futuro: 1 }]],
      [`puntosDebiles/${UUID}`, [{ id: 'x', futuro: 1 }]],
      [`puntosDebiles/${OTRO_UUID}`, [{ id: 'ajeno' }]],
      ['progreso/pno/elementos', [{ elemento: 'solo-cruda' }]],
    ])
    const documentos = aDocumentos(estado, UUID, sinAvisos(), AHORA, crudas)

    expect(documentos.usuario.ajustes).toEqual([...estado.ajustes, cruda])
    expect(documentos.progreso.gtr.elementos.at(-1)).toEqual({ elemento: 'gtr.g1.e99', futuro: 1 })
    expect(documentos.progreso.gtr.lecciones.at(-1)).toEqual({ leccion: 'gtr.g1.l99', futuro: 1 })
    expect(documentos.estadisticas['2026-12'].dias.at(-1)).toEqual({ fecha: '2026-12-09', futuro: 1 })
    expect(documentos.puntosDebiles[UUID].puntos.at(-1)).toEqual({ id: 'x', futuro: 1 })
    expect(Object.keys(documentos.puntosDebiles)).toEqual([UUID])
    expect(documentos.progreso.pno.elementos).toHaveLength(2)
  })

  it('las crudas cuentan para el tope de tamaño', () => {
    const grande = { relleno: 'x'.repeat(TOPE_BYTES_DOCUMENTO) }
    const error = capturarError(() => aDocumentos(estado, UUID, sinAvisos(), AHORA, new Map([['usuario', [grande]]])))
    expect(error.codigo).toBe('DOCUMENTO_DEMASIADO_GRANDE')
  })

  it('con excedidos no lanza por el tamaño: anota solo la ruta del documento que no cabe', () => {
    const grande = { relleno: 'x'.repeat(TOPE_BYTES_DOCUMENTO) }
    const excedidos = new Set<string>()
    const documentos = aDocumentos(estado, UUID, sinAvisos(), AHORA, new Map([['progreso/gtr/lecciones', [grande]]]), { excedidos })

    expect([...excedidos]).toEqual(['progreso/gtr'])
    expect(documentos.progreso.pno).toBeDefined()
    expect(documentos.usuario.versionEsquema).toBe(VERSION_DOCUMENTOS)
  })

  it('los campos extra se vuelven a poner en cada documento, sin pisar los conocidos, y cuentan para el tamaño', () => {
    const extras = new Map([
      ['usuario', { futuro: 1, versionEsquema: 99 }],
      ['progreso/gtr', { nuevo: 2 }],
      ['estadisticas/2026-12', { notas: 3 }],
      [`puntosDebiles/${UUID}`, { etiqueta: 4 }],
    ])
    const documentos = aDocumentos(estado, UUID, sinAvisos(), AHORA, undefined, { extras })

    expect(documentos.usuario).toMatchObject({ futuro: 1, versionEsquema: VERSION_DOCUMENTOS })
    expect(documentos.progreso.gtr).toMatchObject({ nuevo: 2 })
    expect(documentos.progreso.pno).not.toHaveProperty('nuevo')
    expect(documentos.estadisticas['2026-12']).toMatchObject({ notas: 3 })
    expect(documentos.puntosDebiles[UUID]).toMatchObject({ etiqueta: 4 })

    const grande = new Map([['usuario', { relleno: 'x'.repeat(TOPE_BYTES_DOCUMENTO) }]])
    expect(capturarError(() => aDocumentos(estado, UUID, sinAvisos(), AHORA, undefined, { extras: grande })).codigo).toBe('DOCUMENTO_DEMASIADO_GRANDE')
  })
})

describe('tamanoFirestore (tabla oficial de tamaños)', () => {
  it('cadena = UTF-8 + 1, número = 8, booleano y null = 1', () => {
    expect(tamanoFirestore('abc')).toBe(4)
    expect(tamanoFirestore('')).toBe(1)
    expect(tamanoFirestore('á')).toBe(3)
    expect(tamanoFirestore('€')).toBe(4)
    expect(tamanoFirestore('😀')).toBe(5)
    expect(tamanoFirestore(0)).toBe(8)
    expect(tamanoFirestore(123456789.5)).toBe(8)
    expect(tamanoFirestore(true)).toBe(1)
    expect(tamanoFirestore(null)).toBe(1)
  })

  it('un subrogado suelto cuenta como U+FFFD (3 bytes), igual que TextEncoder', () => {
    const suelto = '\ud83d'
    expect(tamanoFirestore(suelto)).toBe(new TextEncoder().encode(suelto).length + 1)
  })

  it('mapa = cada clave (UTF-8 + 1) más su valor; lista = suma; sin contar los undefined', () => {
    expect(tamanoFirestore({ a: 1 })).toBe(2 + 8)
    expect(tamanoFirestore({ ab: 'x', c: null, d: undefined })).toBe(3 + 2 + 2 + 1)
    expect(tamanoFirestore([1, 'a', { z: true }])).toBe(8 + 2 + (2 + 1))
    expect(tamanoFirestore([])).toBe(0)
  })

  it('un documento suma su nombre (cada tramo + 1, más 16) y 32', () => {
    expect(tamanoDocumento('usuario', {})).toBe(8 + 16 + 32)
    expect(tamanoDocumento('progreso/gtr', { a: 1 })).toBe(9 + 4 + 16 + 10 + 32)
  })

  it('mide más que JSON.stringify con datos numéricos', () => {
    const filas = Array.from({ length: 100 }, () => ({ veces: 1, minutos: 2 }))
    expect(tamanoFirestore(filas)).toBeGreaterThan(bytes(filas))
  })
})

describe('aDocumentos con crudas numéricas grandes', () => {
  // Cada 0 son 1 byte en JSON pero 8 en Firestore: el JSON cabe y el documento real no.
  const numericas = Array.from({ length: Math.ceil(TOPE_BYTES_DOCUMENTO / 8) }, () => 0)

  it('rechaza un documento que por JSON cabría', () => {
    expect(bytes(numericas)).toBeLessThan(TOPE_BYTES_DOCUMENTO)
    const crudas = new Map([['usuario', numericas]])
    expect(capturarError(() => aDocumentos(estado, UUID, sinAvisos(), AHORA, crudas)).codigo).toBe('DOCUMENTO_DEMASIADO_GRANDE')
  })

  it('con excedidos anota la ruta en vez de lanzar', () => {
    const excedidos = new Set<string>()
    aDocumentos(estado, UUID, sinAvisos(), AHORA, new Map([['usuario', numericas]]), { excedidos })
    expect([...excedidos]).toEqual(['usuario'])
  })
})

describe('leerDocumentos: límites y documento propio', () => {
  const lectura = (documentos: Parameters<typeof deDocumentos>[0], propio?: string, avisar = sinAvisos()) => leerDocumentos(documentos, avisar, AHORA, propio)
  const dia = (fecha: string, dispositivo: string) => ({ fecha, dispositivo, minutos: 1 })
  const dispositivoN = (n: number) => `${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000`
  const punto = (elemento: string) => ({ id: `gtr.nota.${elemento}`, instrumento: 'gtr', tipo: 'nota', elemento, veces: 1, ultimaVez: FECHA })

  it('un mes de estadisticas con más de DISPOSITIVOS_MAXIMOS dispositivos distintos es intocable, y con el máximo no', () => {
    const dias = (cuantos: number) => Array.from({ length: cuantos }, (_, i) => dia('2026-12-01', dispositivoN(i)))
    const resultado = lectura({ estadisticas: { '2026-12': { dias: dias(DISPOSITIVOS_MAXIMOS + 1) }, '2026-11': { dias: dias(DISPOSITIVOS_MAXIMOS).map((d) => ({ ...d, fecha: '2026-11-01' })) } } })

    expect([...resultado.intocables]).toEqual(['estadisticas/2026-12'])
    expect(resultado.estado.estadisticasDia).toHaveLength(DISPOSITIVOS_MAXIMOS * 2 + 1)
  })

  it('los meses que entradasRecientes descarta por pasar de DOCUMENTOS_MAXIMOS quedan intocables', () => {
    const estadisticas = Object.fromEntries(
      Array.from({ length: DOCUMENTOS_MAXIMOS + 2 }, (_, i) => {
        const mes = `${2000 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
        return [mes, { dias: [] }]
      }),
    )
    const resultado = lectura({ estadisticas })

    expect([...resultado.intocables].sort()).toEqual(['estadisticas/2000-01', 'estadisticas/2000-02'])
  })

  it('la lista propia de puntos débiles con una fila inválida se valida fila a fila y reescribirla da el mismo documento', () => {
    const documento = { puntos: [punto('c1t1'), { id: 1 }, punto('c2t2')] }
    const resultado = lectura({ puntosDebiles: { [UUID]: documento } }, UUID)

    expect(resultado.estado.puntosDebiles[UUID].map((p) => p.elemento)).toEqual(['c1t1', 'c2t2'])
    const base = aDocumentos(resultado.estado, UUID, sinAvisos(), AHORA, resultado.crudas, { extras: resultado.extras })
    expect(base.puntosDebiles[UUID]).toEqual({ puntos: [punto('c1t1'), punto('c2t2'), { id: 1 }] })
  })

  it('sin el dispositivo propio, el documento con una fila inválida sigue siendo «no traído»', () => {
    const resultado = lectura({ puntosDebiles: { [UUID]: { puntos: [punto('c1t1'), { id: 1 }] } } })

    expect(resultado.estado.puntosDebiles[UUID]).toBeUndefined()
  })

  it('guarda los extras del documento propio aunque sus puntos no valgan', () => {
    const resultado = lectura({ puntosDebiles: { [UUID]: { puntos: 'x', etiqueta: 'y' } } }, UUID)

    expect(Object.fromEntries(resultado.extras)).toEqual({ [`puntosDebiles/${UUID}`]: { etiqueta: 'y' } })
  })

  it('de las claves prohibidas solo filtra __proto__: constructor y prototype se conservan como campos propios', () => {
    const documento = JSON.parse('{"versionEsquema": 1, "ajustes": [], "constructor": {"a": 1}, "prototype": 2, "__proto__": {"x": 1}}')
    const { extras } = lectura({ usuario: documento })
    const guardados = extras.get('usuario') as Record<string, unknown>

    expect(Object.keys(guardados).sort()).toEqual(['constructor', 'prototype'])
    expect(Object.hasOwn(guardados, 'constructor')).toBe(true)
    const reescrito = aDocumentos(estado, UUID, sinAvisos(), AHORA, undefined, { extras })
    expect(reescrito.usuario).toMatchObject({ constructor: { a: 1 }, prototype: 2 })
    expect(Object.getPrototypeOf(reescrito.usuario)).toBe(Object.prototype)
  })
})
