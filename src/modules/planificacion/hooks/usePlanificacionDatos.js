import { useMemo } from 'react'
import { useConsulta } from './useConsulta'
import {
  cargarEmpleados,
  cargarClasificacion,
  cargarDetalleJornadas,
  cargarMensualReciente,
  cargarUltimaFechaHoras,
  cargarFeriados,
} from './datos'
import { derivarJornadas, construirResolverJornada } from '../lib/jornadas'
import { ausentismoPorPuesto } from '../lib/ausentismo'
import { realPorPuesto } from '../lib/real'
import { periodoActual } from '../lib/calendario'

export function usePlanificacionDatos() {
  const todosEmpleados = useConsulta(cargarEmpleados, [])
  const clasif = useConsulta(cargarClasificacion, new Map())
  const detalle = useConsulta(cargarDetalleJornadas, [])
  const mensual = useConsulta(cargarMensualReciente, [])
  const ultimaFecha = useConsulta(cargarUltimaFechaHoras, null)
  const feriados = useConsulta(cargarFeriados, [])

  const empleados = useMemo(() => todosEmpleados.data.filter((e) => e.activo), [todosEmpleados.data])
  const resolverJornada = useMemo(
    () => construirResolverJornada(derivarJornadas(detalle.data), empleados),
    [detalle.data, empleados]
  )
  // El ausentismo histórico solo mira meses cerrados; el mes en curso
  // todavía está a medio cargar.
  const ausentismo = useMemo(() => {
    const actual = periodoActual()
    const cerrados = mensual.data.filter((f) => String(f.periodo).slice(0, 7) < actual)
    return ausentismoPorPuesto(cerrados, empleados)
  }, [mensual.data, empleados])
  const real = useMemo(() => realPorPuesto(mensual.data, todosEmpleados.data), [mensual.data, todosEmpleados.data])
  const feriadosSet = useMemo(() => new Set(feriados.data.map((f) => f.fecha)), [feriados.data])

  const todas = [todosEmpleados, clasif, detalle, mensual, ultimaFecha, feriados]
  // Solo bloquea la falta de datos base (personal y horas). Los feriados
  // vienen de una tabla propia: si falla, el resto del módulo igual sirve
  // y se avisa.
  const errorBloqueante = [todosEmpleados, clasif, detalle, mensual, ultimaFecha].find((c) => c.error)?.error
  const errorConfig = feriados.error

  return {
    cargandoInicial: todas.some((c) => !c.listo),
    errorBloqueante,
    errorConfig,
    empleados,
    todosEmpleados: todosEmpleados.data,
    mapaClasif: clasif.data,
    resolverJornada,
    ausentismo,
    real,
    ultimaFechaHoras: ultimaFecha.data,
    feriados: feriados.data,
    feriadosSet,
    recargarFeriados: feriados.recargar,
  }
}
