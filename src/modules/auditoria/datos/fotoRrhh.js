import { supabase } from '../../../app/supabaseClient'
import { traerTodo, hoyISO, sumarDias } from './paginado'

// Datos de personas del proyecto "Legajos" (sync de Tango) + citaciones de
// operativos de este panel + feriados de Planificación. SOLO LECTURA.

export const DIAS_DETALLE = 45
export const MESES_MENSUAL = 4
const OPERATIVOS = 12

export async function cargarFotoRrhh() {
  const hoy = hoyISO()
  const desde = sumarDias(hoy, -DIAS_DETALLE)
  const periodoDesde = (() => {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - (MESES_MENSUAL - 1))
    return d.toISOString().slice(0, 7) + '-01'
  })()

  const [empleados, citaciones, detalle, mensual, feriados] = await Promise.all([
    traerTodo(() =>
      supabase.from('empleados').select('legajo, empresa, apellido_y_nombre, desc_puesto, activo').order('legajo')
    ),
    supabase
      .from('citaciones')
      .select('id, fecha, tipo, estado, citacion_detalle(legajo, empresa, apellido_y_nombre, desc_puesto, ot, situacion)')
      .lte('fecha', hoy)
      .order('fecha', { ascending: false })
      .limit(OPERATIVOS)
      .then((r) => {
        if (r.error) throw r.error
        return r.data || []
      }),
    traerTodo(() =>
      supabase
        .from('rrhh_horas_detalle')
        .select('id, legajo, empresa, fecha, tipo_hora, hs_trabajadas')
        .gte('fecha', desde)
        .gt('hs_trabajadas', 0)
        .order('id')
    ),
    traerTodo(() =>
      supabase
        .from('rrhh_horas_mensual')
        .select('legajo, empresa, periodo, hs_esperadas, hs_normales, hs_extra50, hs_extra100, hs_ausencias, hs_no_justificadas')
        .gte('periodo', periodoDesde)
        .order('id')
    ),
    supabase.rpc('produccion_listar_feriados').then((r) => (r.error ? [] : r.data || [])),
  ])

  // Horas de los días de operativo que quedaron fuera de la ventana de detalle.
  const fechasOp = citaciones.map((c) => c.fecha).filter((f) => f < desde)
  const detalleOp = fechasOp.length
    ? await traerTodo(() =>
        supabase
          .from('rrhh_horas_detalle')
          .select('id, legajo, empresa, fecha, tipo_hora, hs_trabajadas')
          .in('fecha', fechasOp)
          .gt('hs_trabajadas', 0)
          .order('id')
      )
    : []

  return {
    empleados,
    citaciones,
    detalle: [...detalle, ...detalleOp],
    desdeDetalle: desde,
    mensual,
    feriados: new Set(feriados.map((f) => f.fecha)),
  }
}
