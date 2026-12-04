import { describe, expect, it, vi } from 'vitest'
import type { PuntoDebil } from '../data/esquema.ts'
import { fusionarPuntosDebiles, type PuntosDebilesPorDispositivo } from './fusion.ts'
import {
  comoFila,
  DISPOSITIVOS_MAXIMOS,
  FECHA_MINIMA,
  FILAS_MAXIMAS,
  FILAS_MAXIMAS_IMPORTADAS,
  LONGITUD_MAXIMA_CADENA,
  MARGEN_FUTURO_MS,
  validarAjuste,
  validarAjustes,
  validarCalibraciones,
  validarCalibracion,
  validarDetalleIntento,
  validarDetallesIntento,
  validarEstadisticaDia,
  validarEstadisticasDia,
  validarIntento,
  validarIntentos,
  validarLista,
  validarProgresoElemento,
  validarProgresoElementos,
  validarProgresoLeccion,
  validarProgresoLecciones,
  validarPuntoDebil,
  validarPuntosDebiles,
  validarPuntosDebilesPorDispositivo,
} from './validar.ts'

const UUID = '123e4567-e89b-42d3-a456-426614174000'
const FECHA = '2026-12-03T10:00:00.000Z'
const AHORA = new Date('2026-12-03T12:00:00.000Z')

const progresoElemento = { elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, superadoEn: FECHA, cambiadoEn: FECHA }
const progresoLeccion = { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'prueba' }
const estadistica = { fecha: '2026-12-03', dispositivo: UUID, minutos: 12.5 }
const puntoDebil = { id: 'gtr.nota.c2t3', instrumento: 'gtr', tipo: 'nota', elemento: 'c2t3', veces: 3, ultimaVez: FECHA }
const ajuste = { clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }
const intento = {
  id: UUID, elemento: 'obra.greensleeves.gtr', instrumento: 'gtr', modo: 'actuacion', inicio: FECHA, duracionMs: 60000,
  tempoPorcentaje: 80, puntuacion: 88, estrellas: 2, desglose: { notas: 90, ritmo: 85.5 }, calibracionMs: 120, dispositivo: UUID,
}
const detalle = { intento: UUID, inicio: FECHA, notas: [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1, fraccionAfinada: 0.5 }] }
const calibracion = { dispositivo: UUID, equipoAudio: '0123456789abcdef', retardoMs: 100, dispersionMs: 10, fecha: FECHA }

describe('entradas que no son objetos', () => {
  it.each([null, undefined, 5, 'texto', [], true])('rechaza %j', (x) => {
    expect(validarProgresoElemento(x)).toBeNull()
    expect(validarIntento(x)).toBeNull()
    expect(validarAjuste(x)).toBeNull()
  })
})

describe('datos válidos', () => {
  it.each([
    ['progresoElemento', validarProgresoElemento, progresoElemento],
    ['progresoLeccion', validarProgresoLeccion, progresoLeccion],
    ['estadisticaDia', validarEstadisticaDia, estadistica],
    ['puntoDebil', validarPuntoDebil, puntoDebil],
    ['ajuste', validarAjuste, ajuste],
    ['intento', validarIntento, intento],
    ['detalleIntento', validarDetalleIntento, detalle],
    ['calibracion', validarCalibracion, calibracion],
  ] as const)('acepta %s tal cual', (_nombre, validar, fila) => {
    expect(validar(fila)).toEqual(fila)
  })

  it('acepta los campos opcionales ausentes', () => {
    const { superadoEn: _s, ...sin } = progresoElemento
    expect(validarProgresoElemento({ ...sin, superado: false })).toEqual({ ...sin, superado: false })
    expect(validarProgresoLeccion({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: false })).toEqual({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: false })
    expect(validarCalibracion({ ...calibracion, equipoAudio: 'predeterminado' })).not.toBeNull()
  })
})

describe('campos de más', () => {
  it('los quita sin guardarlos', () => {
    const resultado = validarProgresoElemento({ ...progresoElemento, extra: 'x', admin: true })
    expect(resultado).toEqual(progresoElemento)
    expect(resultado).not.toHaveProperty('extra')
    expect(validarIntento({ ...intento, desglose: { notas: 1, ritmo: 1, otro: 2 } })?.desglose).toEqual({ notas: 1, ritmo: 1 })
    expect(validarDetalleIntento({ ...detalle, notas: [{ ...detalle.notas[0], raro: 1 }] })).toEqual(detalle)
  })

  it('no lee propiedades heredadas', () => {
    const fila = Object.create({ ...progresoElemento }) as Record<string, unknown>
    expect(Object.keys(fila)).toEqual([])
    expect(fila.elemento).toBe('gtr.g1.e01')
    expect(validarProgresoElemento(fila)).toBeNull()
  })

  it('trata null como ausente en los opcionales y no lo copia a la fila', () => {
    const { superadoEn: _s, ...sin } = progresoElemento
    expect(validarProgresoElemento({ ...sin, superado: false, superadoEn: null })).toEqual({ ...sin, superado: false })
    expect(validarProgresoLeccion({ ...progresoLeccion, superadaEn: null, como: null })).toEqual({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true })
    const sinOpcionales = validarIntento({ ...intento, calibracionMs: null })
    expect(sinOpcionales).not.toBeNull()
    expect(sinOpcionales).not.toHaveProperty('calibracionMs')
    const nota = validarDetalleIntento({ ...detalle, notas: [{ ...detalle.notas[0], fraccionAfinada: null }] })
    expect(nota?.notas[0]).not.toHaveProperty('fraccionAfinada')
    expect(validarIntento({ ...intento, desglose: { notas: 1, ritmo: 1, afinacion: null } })?.desglose).toEqual({ notas: 1, ritmo: 1 })
  })

  it('un null en un campo obligatorio sigue siendo inválido', () => {
    expect(validarProgresoElemento({ ...progresoElemento, cambiadoEn: null })).toBeNull()
    expect(validarIntento({ ...intento, dispositivo: null })).toBeNull()
  })
})

describe('claves de prototipo', () => {
  it.each(['__proto__', 'constructor', 'prototype'])('rechaza la fila con la clave propia %s', (clave) => {
    const fila = JSON.parse(`{"${clave}":{"polluted":true}}`) as Record<string, unknown>
    expect(validarProgresoElemento({ ...progresoElemento, ...fila })).toBeNull()
    expect(validarAjuste({ ...ajuste, ...fila })).toBeNull()
    expect(validarDetalleIntento({ ...detalle, notas: [{ ...detalle.notas[0], ...fila }] })).toBeNull()
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('un ajuste con clave __proto__ o constructor no es válido', () => {
    expect(validarAjuste({ clave: '__proto__', valor: 'es', cambiadoEn: FECHA })).toBeNull()
    expect(validarAjuste({ clave: 'constructor', valor: 'es', cambiadoEn: FECHA })).toBeNull()
  })
})

describe('progreso de elementos y lecciones', () => {
  it.each([
    ['id de lección en un elemento', { elemento: 'gtr.g1.l01' }],
    ['id con forma inválida', { elemento: 'gtr.g9.e01' }],
    ['id enorme', { elemento: `obra.${'a'.repeat(1000)}.gtr` }],
    ['id no cadena', { elemento: 5 }],
    ['instrumento desconocido', { instrumento: 'tuba' }],
    ['puntuación negativa', { mejorPuntuacion: -1 }],
    ['puntuación sobre 100', { mejorPuntuacion: 101 }],
    ['puntuación decimal', { mejorPuntuacion: 50.5 }],
    ['puntuación NaN', { mejorPuntuacion: NaN }],
    ['puntuación Infinity', { mejorPuntuacion: Infinity }],
    ['estrellas de más', { mejoresEstrellas: 4 }],
    ['superado no booleano', { superado: 'true' }],
    ['fecha imposible', { cambiadoEn: '2026-02-30T10:00:00.000Z' }],
    ['hora imposible', { cambiadoEn: '2026-12-03T25:00:00.000Z' }],
    ['fecha sin zona', { cambiadoEn: '2026-12-03T10:00:00.000' }],
    ['hora 24', { cambiadoEn: '2026-12-03T24:00:00.000Z' }],
    ['fecha de texto', { cambiadoEn: 'ayer' }],
    ['fecha enorme', { cambiadoEn: `2026-12-03T10:00:00.000Z${'0'.repeat(10000)}` }],
    ['superadoEn inválida', { superadoEn: 'x' }],
    ['fecha con zona horaria', { cambiadoEn: '2026-12-03T10:00:00.000+01:00' }],
    ['fecha con zona horaria sin fracción', { cambiadoEn: '2026-12-03T10:00:00+01:00' }],
    ['fecha con Z sin fracción', { cambiadoEn: '2026-12-03T10:00:00Z' }],
    ['fracción de 1 dígito', { cambiadoEn: '2026-12-03T10:00:00.5Z' }],
    ['fracción de 9 dígitos', { cambiadoEn: '2026-12-03T10:00:00.123456789Z' }],
    ['año 9999', { cambiadoEn: '9999-12-31T23:59:59.999Z' }],
    ['fecha ausente', { cambiadoEn: undefined }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarProgresoElemento({ ...progresoElemento, ...cambio })).toBeNull()
  })

  it.each([
    ['ejercicio de guitarra con instrumento pno', { elemento: 'gtr.g1.e01', instrumento: 'pno' }],
    ['obra de piano con instrumento gtr', { elemento: 'obra.oda-alegria.pno', instrumento: 'gtr' }],
    ['superado sin superadoEn', { superadoEn: undefined }],
    ['superadoEn sin superado', { superado: false }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarProgresoElemento({ ...progresoElemento, ...cambio })).toBeNull()
  })

  it('el elemento puede ser un ejercicio o una obra, no una lección ni una prueba', () => {
    expect(validarProgresoElemento({ ...progresoElemento, elemento: 'obra.oda-alegria.pno', instrumento: 'pno' })).not.toBeNull()
    expect(validarProgresoElemento({ ...progresoElemento, elemento: 'gtr.g1.prueba' })).toBeNull()
  })

  it.each([
    ['id de ejercicio en una lección', { leccion: 'gtr.g1.e01' }],
    ['instrumento inválido', { instrumento: 1 }],
    ['lección de guitarra con instrumento pno', { instrumento: 'pno' }],
    ['como desconocido', { como: 'regalo' }],
    ['superada no booleano', { superada: 1 }],
    ['superadaEn imposible', { superadaEn: '2025-13-01T00:00:00.000Z' }],
  ])('rechaza la lección con %s', (_caso, cambio) => {
    expect(validarProgresoLeccion({ ...progresoLeccion, ...cambio })).toBeNull()
  })
})

describe('estadísticas del día', () => {
  it.each([
    ['día imposible', { fecha: '2026-02-29' }],
    ['día con hora', { fecha: FECHA }],
    ['dispositivo que no es UUID', { dispositivo: 'mi-movil' }],
    ['minutos negativos', { minutos: -1 }],
    ['minutos sobre 1440', { minutos: 1441 }],
    ['minutos NaN', { minutos: NaN }],
    ['minutos Infinity', { minutos: Infinity }],
    ['minutos texto', { minutos: '5' }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarEstadisticaDia({ ...estadistica, ...cambio })).toBeNull()
  })

  it('rechaza un día futuro y acepta hoy y mañana (margen de un día)', () => {
    expect(validarEstadisticaDia({ ...estadistica, fecha: '2026-12-03' }, AHORA)).not.toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '2026-12-04' }, AHORA)).not.toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '2026-12-05' }, AHORA)).toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '9999-12-31' }, AHORA)).toBeNull()
  })

  it('acepta los bordes 0 y 1440 y el 29 de febrero bisiesto', () => {
    expect(validarEstadisticaDia({ ...estadistica, minutos: 0 })).not.toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, minutos: 1440, fecha: '2028-02-29' }, new Date('2028-03-01T00:00:00.000Z'))).not.toBeNull()
  })
})

describe('puntos débiles', () => {
  it.each([
    ['id que no corresponde', { id: 'gtr.ritmo.c2t3' }],
    ['elemento con forma inválida', { elemento: 'c0t3', id: 'gtr.nota.c0t3' }],
    ['elemento enorme', { elemento: `c1t${'9'.repeat(1000)}` }],
    ['tipo desconocido', { tipo: 'magia', id: 'gtr.magia.c2t3' }],
    ['veces 0', { veces: 0 }],
    ['veces 6', { veces: 6 }],
    ['veces decimal', { veces: 2.5 }],
    ['veces NaN', { veces: NaN }],
    ['fecha inválida', { ultimaVez: '2026-00-10T00:00:00.000Z' }],
    ['elemento con cuerda de 3 cifras', { elemento: 'c100t3', id: 'gtr.nota.c100t3' }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarPuntoDebil({ ...puntoDebil, ...cambio })).toBeNull()
  })
})

describe('ajustes', () => {
  it.each([
    ['valor fuera de la lista', { valor: 'morado' }],
    ['clave desconocida', { clave: 'otra' }],
    ['valor de otro ajuste', { clave: 'idioma', valor: 'oscuro' }],
    ['objetivo diario como texto', { clave: 'objetivoDiario', valor: '15' }],
    ['valor objeto', { valor: { toString: 'x' } }],
    ['fecha inválida', { cambiadoEn: 'hoy' }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarAjuste({ ...ajuste, ...cambio })).toBeNull()
  })

  it('acepta un objetivo diario válido', () => {
    expect(validarAjuste({ clave: 'objetivoDiario', valor: 15, cambiadoEn: FECHA })).not.toBeNull()
  })
})

describe('intentos', () => {
  it.each([
    ['id que no es UUID', { id: '1' }],
    ['modo desconocido', { modo: 'otro' }],
    ['duración negativa', { duracionMs: -5 }],
    ['duración Infinity', { duracionMs: Infinity }],
    ['tempo 0', { tempoPorcentaje: 0 }],
    ['tempo 101', { tempoPorcentaje: 101 }],
    ['puntuación 101', { puntuacion: 101 }],
    ['estrellas 4', { estrellas: 4 }],
    ['desglose con NaN', { desglose: { notas: NaN, ritmo: 1 } }],
    ['desglose no objeto', { desglose: 'x' }],
    ['calibración sobre el máximo', { calibracionMs: 501 }],
    ['elemento enorme', { elemento: 'x'.repeat(100000) }],
    ['dispositivo ausente', { dispositivo: undefined }],
    ['ejercicio de guitarra con instrumento pno', { elemento: 'gtr.g1.e01', instrumento: 'pno' }],
    ['obra de guitarra con instrumento pno', { instrumento: 'pno' }],
    ['actuación sin puntuación', { puntuacion: undefined }],
    ['actuación sin estrellas', { estrellas: undefined }],
    ['estrellas que no corresponden a la puntuación', { estrellas: 3 }],
    ['práctica con puntuación', { modo: 'practica', estrellas: undefined, desglose: undefined }],
    ['práctica con estrellas', { modo: 'practica', puntuacion: undefined, desglose: undefined }],
    ['práctica con desglose', { modo: 'practica', puntuacion: undefined, estrellas: undefined }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarIntento({ ...intento, ...cambio })).toBeNull()
  })

  it('acepta un ejercicio de piano con su instrumento y las estrellas de su puntuación', () => {
    const fila = { ...intento, elemento: 'pno.g2.e03', instrumento: 'pno', puntuacion: 95, estrellas: 3 }
    expect(validarIntento(fila)).toEqual(fila)
  })

  it('acepta una práctica sin puntuación, estrellas, desglose ni calibración', () => {
    const { puntuacion: _p, estrellas: _e, desglose: _d, calibracionMs: _c, ...practica } = intento
    expect(validarIntento({ ...practica, modo: 'practica' })).toEqual({ ...practica, modo: 'practica' })
  })
})

describe('detalle de intentos', () => {
  it.each([
    ['notas que no son lista', { notas: {} }],
    ['nota inválida', { notas: [{ i: -1, tono: 'x', ritmo: 'y', compas: 1 }] }],
    ['tono enorme', { notas: [{ i: 0, tono: 'x'.repeat(LONGITUD_MAXIMA_CADENA + 1), ritmo: 'y', compas: 1 }] }],
    ['fracción afinada fuera de 0-1', { notas: [{ i: 0, tono: 'x', ritmo: 'y', compas: 1, fraccionAfinada: 2 }] }],
    ['intento que no es UUID', { intento: 'abc' }],
    ['tono fuera de la lista', { notas: [{ i: 0, tono: 'cualquiera', ritmo: 'aTiempo', compas: 1 }] }],
    ['ritmo fuera de la lista', { notas: [{ i: 0, tono: 'correcta', ritmo: 'tarde', compas: 1 }] }],
    ['demasiadas notas', { notas: Array.from({ length: 5001 }, (_, i) => ({ i, tono: 'x', ritmo: 'y', compas: 1 })) }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarDetalleIntento({ ...detalle, ...cambio })).toBeNull()
  })
})

describe('valores de nota', () => {
  it.each(['correcta', 'octava', 'equivocada', 'noTocada'])('acepta el tono %s', (tono) => {
    expect(validarDetalleIntento({ ...detalle, notas: [{ i: 0, tono, ritmo: 'aTiempo', compas: 0 }] })).not.toBeNull()
  })

  it.each(['aTiempo', 'adelantada', 'atrasada', 'noTocada', 'noExigido'])('acepta el ritmo %s', (ritmo) => {
    expect(validarDetalleIntento({ ...detalle, notas: [{ i: 0, tono: 'correcta', ritmo, compas: 0 }] })).not.toBeNull()
  })
})

describe('fechas', () => {
  const conFecha = (cambiadoEn: string) => validarProgresoElemento({ ...progresoElemento, cambiadoEn }, AHORA)

  it('acepta ahora y hasta un día en el futuro; rechaza más', () => {
    expect(conFecha(AHORA.toISOString())).not.toBeNull()
    expect(conFecha(new Date(AHORA.getTime() + MARGEN_FUTURO_MS).toISOString())).not.toBeNull()
    expect(conFecha(new Date(AHORA.getTime() + MARGEN_FUTURO_MS + 1).toISOString())).toBeNull()
    expect(conFecha('2026-12-05T12:00:00.000Z')).toBeNull()
  })

  it.each([
    ['zona horaria', '2026-12-03T10:00:00.000+01:00'],
    ['zona horaria con signo negativo', '2026-12-03T10:00:00.000-05:00'],
    ['fracción de 1 dígito', '2026-12-03T10:00:00.5Z'],
    ['fracción de 9 dígitos', '2026-12-03T10:00:00.123456789Z'],
    ['año 9999', '9999-01-01T00:00:00.000Z'],
  ])('rechaza %s', (_caso, fecha) => {
    expect(conFecha(fecha)).toBeNull()
  })

  it('cada validador con fecha rechaza una fecha futura', () => {
    const futura = '2030-01-01T00:00:00.000Z'
    expect(validarProgresoLeccion({ ...progresoLeccion, superadaEn: futura }, AHORA)).toBeNull()
    expect(validarPuntoDebil({ ...puntoDebil, ultimaVez: futura }, AHORA)).toBeNull()
    expect(validarAjuste({ ...ajuste, cambiadoEn: futura }, AHORA)).toBeNull()
    expect(validarIntento({ ...intento, inicio: futura }, AHORA)).toBeNull()
    expect(validarDetalleIntento({ ...detalle, inicio: futura }, AHORA)).toBeNull()
    expect(validarCalibracion({ ...calibracion, fecha: futura }, AHORA)).toBeNull()
  })
})

describe('calibraciones', () => {
  it.each([
    ['equipo con forma inválida', { equipoAudio: 'Micrófono de Marta' }],
    ['retardo negativo', { retardoMs: -1 }],
    ['retardo sobre el máximo', { retardoMs: 501 }],
    ['dispersión sobre el máximo', { dispersionMs: 31 }],
    ['retardo NaN', { retardoMs: NaN }],
    ['fecha inválida', { fecha: '2026-12-03' }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(validarCalibracion({ ...calibracion, ...cambio })).toBeNull()
  })
})

describe('listas', () => {
  it('separa válidos y descartados y avisa sin copiar los datos', () => {
    const avisar = vi.fn()
    const secreto = 'SECRETO-DEL-USUARIO'
    const resultado = validarProgresoElementos([progresoElemento, { ...progresoElemento, elemento: secreto }, 7], avisar)
    expect(resultado.validos).toEqual([progresoElemento])
    expect(resultado.descartados).toBe(2)
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith('progresoElementos', 2)
    expect(JSON.stringify(avisar.mock.calls)).not.toContain(secreto)
  })

  it('por defecto avisa con console.warn', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      validarAjustes([7])
      expect(aviso).toHaveBeenCalledTimes(1)
    } finally {
      aviso.mockRestore()
    }
  })

  it('no avisa si no se descarta nada', () => {
    const avisar = vi.fn()
    expect(validarAjustes([ajuste], avisar)).toEqual({ validos: [ajuste], descartados: 0 })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('una lista vacía es válida', () => {
    expect(validarAjustes([], vi.fn())).toEqual({ validos: [], descartados: 0 })
  })

  it('rechaza lo que no es una lista', () => {
    const avisar = vi.fn()
    expect(validarAjustes({ length: 3 }, avisar)).toEqual({ validos: [], descartados: 1 })
    expect(validarAjustes(null, avisar).validos).toEqual([])
  })

  it.each([
    ['progresoElementos', validarProgresoElementos, progresoElemento],
    ['progresoLecciones', validarProgresoLecciones, progresoLeccion],
    ['estadisticasDia', validarEstadisticasDia, estadistica],
    ['puntosDebiles', validarPuntosDebiles, puntoDebil],
    ['ajustes', validarAjustes, ajuste],
    ['intentos', validarIntentos, intento],
    ['detalleIntentos', validarDetallesIntento, detalle],
    ['calibraciones', validarCalibraciones, calibracion],
  ] as const)('%s: una lista válida no descarta nada y un 7 cuenta como descartado', (nombre, validarTabla, fila) => {
    const avisar = vi.fn()
    expect(validarTabla([fila], avisar, AHORA)).toEqual({ validos: [fila], descartados: 0 })
    expect(avisar).not.toHaveBeenCalled()
    expect(validarTabla([fila, 7], avisar, AHORA)).toEqual({ validos: [fila], descartados: 1 })
    expect(avisar).toHaveBeenCalledWith(nombre, 1)
  })

  it('rechaza una lista de más de FILAS_MAXIMAS entradas sin validarlas', () => {
    const avisar = vi.fn()
    const validar = vi.fn(() => 1)
    const resultado = validarLista('x', new Array(FILAS_MAXIMAS + 1).fill(0), validar, avisar)
    expect(resultado).toEqual({ validos: [], descartados: FILAS_MAXIMAS + 1 })
    expect(validar).not.toHaveBeenCalled()
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining(String(FILAS_MAXIMAS)), FILAS_MAXIMAS + 1)
  })

  it('acepta una lista justo en el tope', () => {
    const resultado = validarLista('x', new Array(FILAS_MAXIMAS).fill(0), () => 1, vi.fn())
    expect(resultado.validos).toHaveLength(FILAS_MAXIMAS)
  })

  it('las tablas que se sincronizan mantienen el tope de FILAS_MAXIMAS', () => {
    const avisar = vi.fn()
    expect(validarAjustes(new Array(FILAS_MAXIMAS).fill(7), avisar).descartados).toBe(FILAS_MAXIMAS)
    expect(avisar).toHaveBeenCalledWith('ajustes', FILAS_MAXIMAS)
    avisar.mockClear()
    expect(validarAjustes(new Array(FILAS_MAXIMAS + 1).fill(ajuste), avisar, AHORA).validos).toEqual([])
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('descartada entera'), FILAS_MAXIMAS + 1)
  })

  it.each([
    ['intentos', validarIntentos],
    ['detalleIntentos', validarDetallesIntento],
  ] as const)('%s admite hasta FILAS_MAXIMAS_IMPORTADAS y rechaza la lista entera por encima', (nombre, validarTabla) => {
    const avisar = vi.fn()
    expect(validarTabla(new Array(FILAS_MAXIMAS + 1).fill(7), avisar).descartados).toBe(FILAS_MAXIMAS + 1)
    expect(avisar).toHaveBeenCalledWith(nombre, FILAS_MAXIMAS + 1)
    avisar.mockClear()
    expect(validarTabla(new Array(FILAS_MAXIMAS_IMPORTADAS).fill(7), avisar).descartados).toBe(FILAS_MAXIMAS_IMPORTADAS)
    expect(avisar).toHaveBeenCalledWith(nombre, FILAS_MAXIMAS_IMPORTADAS)
    avisar.mockClear()
    expect(validarTabla(new Array(FILAS_MAXIMAS_IMPORTADAS + 1).fill(7), avisar).descartados).toBe(FILAS_MAXIMAS_IMPORTADAS + 1)
    expect(avisar).toHaveBeenCalledWith(expect.stringContaining('descartada entera'), FILAS_MAXIMAS_IMPORTADAS + 1)
  })
})

describe('endurecimiento de V3.4', () => {
  it('rechaza estrellas que no salen de la mejor puntuación', () => {
    expect(validarProgresoElemento({ ...progresoElemento, mejorPuntuacion: 50, mejoresEstrellas: 3 }, AHORA)).toBeNull()
    expect(validarProgresoElemento({ ...progresoElemento, mejorPuntuacion: 96, mejoresEstrellas: 2 }, AHORA)).toBeNull()
    expect(validarProgresoElemento({ ...progresoElemento, mejorPuntuacion: 96, mejoresEstrellas: 3 }, AHORA)).not.toBeNull()
    expect(validarProgresoElemento({ ...progresoElemento, mejorPuntuacion: 0, mejoresEstrellas: 0, superado: false, superadoEn: undefined }, AHORA)).not.toBeNull()
  })

  it('rechaza fechas anteriores a FECHA_MINIMA y acepta el límite', () => {
    expect(validarAjuste({ ...ajuste, cambiadoEn: '0000-01-01T00:00:00.000Z' }, AHORA)).toBeNull()
    expect(validarAjuste({ ...ajuste, cambiadoEn: '2024-12-31T23:59:59.999Z' }, AHORA)).toBeNull()
    expect(validarAjuste({ ...ajuste, cambiadoEn: FECHA_MINIMA }, AHORA)).not.toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '0000-01-01' }, AHORA)).toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '2024-12-31' }, AHORA)).toBeNull()
    expect(validarEstadisticaDia({ ...estadistica, fecha: '2025-01-01' }, AHORA)).not.toBeNull()
  })

  it('rechaza una lección no superada con superadaEn o como', () => {
    const base = { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: false }
    expect(validarProgresoLeccion(base, AHORA)).toEqual(base)
    expect(validarProgresoLeccion({ ...base, superadaEn: FECHA }, AHORA)).toBeNull()
    expect(validarProgresoLeccion({ ...base, como: 'prueba' }, AHORA)).toBeNull()
  })
})

describe('UUID en mayúsculas', () => {
  const MAYUS = UUID.toUpperCase()
  it('se rechaza en estadística, intento y clave del mapa', () => {
    expect(validarEstadisticaDia({ ...estadistica, dispositivo: MAYUS }, AHORA)).toBeNull()
    expect(validarIntento({ ...intento, dispositivo: MAYUS }, AHORA)).toBeNull()
    expect(validarIntento({ ...intento, id: MAYUS }, AHORA)).toBeNull()
    const r = validarPuntosDebilesPorDispositivo({ [MAYUS]: [puntoDebil] }, vi.fn(), AHORA)
    expect(Object.keys(r)).toEqual([])
  })
})

describe('puntos débiles duplicados', () => {
  it('deja una fila por id: mayor ultimaVez, luego mayor veces, luego la primera', () => {
    const avisar = vi.fn()
    const vieja = { ...puntoDebil, ultimaVez: '2026-12-01T00:00:00.000Z', veces: 5 }
    const nueva = { ...puntoDebil, ultimaVez: '2026-12-02T00:00:00.000Z', veces: 1 }
    const r1 = validarPuntosDebiles([vieja, nueva], avisar, AHORA)
    expect(r1.validos).toEqual([nueva])
    expect(r1.descartados).toBe(1)
    expect(avisar).toHaveBeenCalledTimes(1)
    const masVeces = { ...nueva, veces: 3 }
    expect(validarPuntosDebiles([nueva, masVeces], vi.fn(), AHORA).validos).toEqual([masVeces])
    expect(validarPuntosDebiles([masVeces, nueva], vi.fn(), AHORA).validos).toEqual([masVeces])
    const igual = { ...nueva }
    const r2 = validarPuntosDebiles([nueva, igual, 7], vi.fn(), AHORA)
    expect(r2.validos).toHaveLength(1)
    expect(r2.descartados).toBe(2)
  })
})

describe('mapa de puntos débiles por dispositivo', () => {
  const sinAviso = () => {}
  const OTRO = '223e4567-e89b-42d3-a456-426614174000'

  it('valida cada lista y devuelve un mapa sin prototipo', () => {
    const r = validarPuntosDebilesPorDispositivo({ [UUID]: [puntoDebil] }, sinAviso, AHORA)
    expect(r[UUID]).toEqual([puntoDebil])
    expect(Object.getPrototypeOf(r)).toBeNull()
  })

  it('descarta claves que no son UUID y avisa', () => {
    const avisar = vi.fn()
    const r = validarPuntosDebilesPorDispositivo({ [UUID]: [puntoDebil], 'no-uuid': [puntoDebil] }, avisar, AHORA)
    expect(Object.keys(r)).toEqual([UUID])
    expect(avisar).toHaveBeenCalledWith('puntosDebilesPorDispositivo', 1)
  })

  it('un mapa con __proto__ como clave propia se descarta entero', () => {
    const mapa = JSON.parse(`{"${UUID}":[],"__proto__":{"polluted":true}}`) as unknown
    expect(Object.keys(validarPuntosDebilesPorDispositivo(mapa, sinAviso, AHORA))).toEqual([])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('descarta el mapa entero con más de DISPOSITIVOS_MAXIMOS dispositivos', () => {
    const uuidN = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`
    const mapa = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [uuidN(i), [puntoDebil]]))
    expect(Object.keys(validarPuntosDebilesPorDispositivo(mapa(DISPOSITIVOS_MAXIMOS), sinAviso, AHORA))).toHaveLength(DISPOSITIVOS_MAXIMOS)
    const avisar = vi.fn()
    expect(Object.keys(validarPuntosDebilesPorDispositivo(mapa(DISPOSITIVOS_MAXIMOS + 1), avisar, AHORA))).toEqual([])
    expect(avisar).toHaveBeenCalledTimes(1)
  })

  it('una lista con cualquier fila inválida no se pone (no traída) y no tumba el resto', () => {
    const avisar = vi.fn()
    const otro = '223e4567-e89b-42d3-a456-426614174000'
    const r = validarPuntosDebilesPorDispositivo({ [UUID]: 'basura', [otro]: [puntoDebil] }, avisar, AHORA)
    expect(Object.keys(r)).toEqual([otro])
    expect(avisar).toHaveBeenCalledWith('puntosDebilesPorDispositivo', 1)
  })

  it('con filas inválidas o por encima del tope no se pone la clave y la fusión no borra nada', () => {
    const local: PuntosDebilesPorDispositivo = { [UUID]: [puntoDebil as PuntoDebil] }
    const masDelTope = Array.from({ length: FILAS_MAXIMAS + 1 }, () => puntoDebil)
    for (const lista of [[{}], [puntoDebil, 7], masDelTope]) {
      const remoto = validarPuntosDebilesPorDispositivo({ [UUID]: lista }, sinAviso, AHORA)
      expect(UUID in remoto).toBe(false)
      expect(fusionarPuntosDebiles(local, remoto, OTRO)[UUID]).toEqual([puntoDebil])
    }
  })

  it('una lista que llega vacía de verdad sí se pone y vacía al fusionar', () => {
    const remoto = validarPuntosDebilesPorDispositivo({ [UUID]: [] }, sinAviso, AHORA)
    expect(remoto[UUID]).toEqual([])
    expect(fusionarPuntosDebiles({ [UUID]: [puntoDebil as PuntoDebil] }, remoto, OTRO)[UUID]).toEqual([])
  })

  it.each([null, [], 'x', 5])('entrada que no es un objeto (%j) da un mapa vacío', (x) => {
    expect(Object.keys(validarPuntosDebilesPorDispositivo(x, sinAviso, AHORA))).toEqual([])
  })
})

describe('comoFila', () => {
  it('devuelve el objeto plano y rechaza lo que no lo es o trae claves peligrosas', () => {
    const fila = { a: 1 }
    expect(comoFila(fila)).toBe(fila)
    for (const valor of [null, undefined, 7, 'x', [1], JSON.parse('{"__proto__": 1}'), { constructor: 1 }, { prototype: 1 }]) {
      expect(comoFila(valor)).toBeNull()
    }
  })
})
