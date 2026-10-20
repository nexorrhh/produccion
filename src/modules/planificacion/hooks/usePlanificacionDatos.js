import { useMemo } from 'react'
import { useConsulta } from './useConsulta'
import {
  cargarEmpleados,
  cargarClasificacion,
  cargarDetalleJornadas,
  cargarMensualReciente,
  cargarFeriados,
  cargarEquivalencias,
  cargarCargaOts,
} from './datos'
import { derivarJornadas, construirResolverJornada } from '../lib/jornadas'
import { ausentismoPorPuesto } from '../lib/ausentismo'

const CARGA_VACIA = { ots: [], presupuestadas: [], realizadas: [] }

export function usePlanificacionDatos() {
  const empleados = useConsulta(cargarEmpleados, [])
  const clasif = useConsulta(cargarClasificacion, new Map())
  const detalle = useConsulta(cargarDetalleJornadas, [])
  const mensual = useConsulta(cargarMensualReciente, [])
  const feriados = useConsulta(cargarFeriados, [])
  const equivalencias = useConsulta(cargarEquivalencias, [])
  const cargaOts = useConsulta(cargarCargaOts, CARGA_VACIA)

  const resolverJornada = useMemo(
    () => construirResolverJornada(derivarJornadas(detalle.data), empleados.data),
    [detalle.data, empleados.data]
  )
  const ausentismo = useMemo(() => ausentismoPorPuesto(mensual.data, empleados.data), [mensual.data, empleados.data])
  const feriadosSet = useMemo(() => new Set(feriados.data.map((f) => f.fecha)), [feriados.data])

  const todas = [empleados, clasif, detalle, mensual, feriados, equivalencias, cargaOts]
  // Solo bloquea la falta de datos base (personal y horas). La carga de OTs
  // viene de otra base (cimomet-v2) y feriados/equivalencias de tablas
  // propias: si alguna falla, el resto del módulo igual sirve y se avisa.
  const errorBloqueante = [empleados, clasif, detalle, mensual].find((c) => c.error)?.error
  const errorConfig = feriados.error || equivalencias.error

  return {
    cargandoInicial: todas.some((c) => !c.listo),
    errorBloqueante,
    errorConfig,
    empleados: empleados.data,
    mapaClasif: clasif.data,
    resolverJornada,
    ausentismo,
    feriados: feriados.data,
    feriadosSet,
    recargarFeriados: feriados.recargar,
    equivalencias: equivalencias.data,
    recargarEquivalencias: equivalencias.recargar,
    cargaOts: cargaOts.data,
    errorCargaOts: cargaOts.error,
  }
}
