import { supabase } from '../../../app/supabaseClient'
import { cimometV2 } from '../../../app/cimometV2Client'
import { fetchTodasLasFilas } from '../lib/fetchPaginado'
import { normPuesto } from '../lib/puestos'
import { isoDia, periodoActual, sumarMeses } from '../lib/calendario'
import { SEMANAS_JORNADA, MESES_HISTORICOS, MESES_HORAS_SIN_OT } from '../lib/ventanas'

// ── Legajos Cimomet/Comoing (solo lectura) ──────────────────────────────

// Todos, activos e inactivos: los activos dan la capacidad; los inactivos
// hacen falta para ubicar en su puesto las horas reales de meses pasados.
export async function cargarEmpleados() {
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('empleados')
      .select('legajo,empresa,apellido_y_nombre,desc_puesto,activo')
      .order('apellido_y_nombre')
      .order('legajo')
      .range(a, b)
  )
}

// Último día que trajo la sincronización de Tango: hasta ahí el mes en
// curso es real, y desde el día siguiente se proyecta.
export async function cargarUltimaFechaHoras() {
  const { data, error } = await supabase
    .from('rrhh_horas_detalle')
    .select('fecha')
    .order('fecha', { ascending: false })
    .limit(1)
  if (error) throw error
  return data?.[0]?.fecha || null
}

export async function cargarClasificacion() {
  const { data, error } = await supabase.from('rrhh_puestos_config').select('desc_puesto,tipo')
  if (error) throw error
  const mapa = new Map()
  ;(data || []).forEach((f) => mapa.set(normPuesto(f.desc_puesto), f.tipo))
  return mapa
}

export async function cargarDetalleJornadas() {
  const desde = new Date()
  desde.setDate(desde.getDate() - SEMANAS_JORNADA * 7)
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('rrhh_horas_detalle')
      .select('legajo,empresa,fecha,hs_esperadas')
      .gte('fecha', isoDia(desde))
      .gt('hs_esperadas', 0)
      .order('id')
      .range(a, b)
  )
}

// Meses cerrados recientes + el mes en curso (parcial, hasta la última
// sincronización). `periodo` en rrhh_horas_mensual es una columna date
// ('YYYY-MM-01'), no texto 'YYYY-MM'.
export async function cargarMensualReciente() {
  const actual = periodoActual()
  const periodos = Array.from({ length: MESES_HISTORICOS + 1 }, (_, i) => sumarMeses(actual, -i) + '-01')
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('rrhh_horas_mensual')
      .select('legajo,empresa,periodo,hs_esperadas,hs_normales,hs_ausencias')
      .in('periodo', periodos)
      .order('id')
      .range(a, b)
  )
}

// ── Configuración propia del módulo (vía RPC, RLS cerrado) ──────────────

export async function cargarFeriados() {
  const { data, error } = await supabase.rpc('produccion_listar_feriados')
  if (error) throw error
  return data || []
}

export async function guardarFeriado({ fecha, descripcion, tipo }, usuario) {
  const { error } = await supabase.rpc('produccion_guardar_feriado', {
    p_fecha: fecha,
    p_descripcion: descripcion,
    p_tipo: tipo,
    p_usuario_id: usuario.id,
  })
  if (error) throw new Error(error.message)
}

export async function borrarFeriado(fecha) {
  const { error } = await supabase.rpc('produccion_borrar_feriado', { p_fecha: fecha })
  if (error) throw new Error(error.message)
}

export async function cargarEquivalencias() {
  const { data, error } = await supabase.rpc('produccion_listar_equivalencias')
  if (error) throw error
  return data || []
}

export async function guardarEquivalencia({ operacion, puesto, externo }, usuario) {
  const { error } = await supabase.rpc('produccion_guardar_equivalencia', {
    p_operacion: operacion,
    p_puesto: puesto || null,
    p_externo: !!externo,
    p_usuario_id: usuario.id,
  })
  if (error) throw new Error(error.message)
}

// ── Horas sin OT ────────────────────────────────────────────────────────
// Horas de Capataz (las carga Tablero_RRHH; acá solo se leen) de los
// últimos meses.
export async function cargarHorasOtRecientes() {
  const desde = sumarMeses(periodoActual(), -(MESES_HORAS_SIN_OT - 1)) + '-01'
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('horas_ot_detalle')
      .select('periodo,legajo,empresa,nombre,operacion,ot,horas,anomalo')
      .gte('periodo', desde)
      .order('id')
      .range(a, b)
  )
}

// Puestos que no cargan OT: tabla compartida con Tablero_RRHH (migración 0019).
export async function cargarPuestosSinOt() {
  const { data, error } = await supabase.rpc('produccion_listar_puestos_sin_ot')
  if (error) throw error
  return data || []
}

export async function guardarPuestoSinOt(puesto, activo, usuario) {
  const { error } = await supabase.rpc('produccion_guardar_puesto_sin_ot', {
    p_puesto: puesto,
    p_activo: activo,
    p_usuario_id: usuario.id,
  })
  if (error) throw new Error(error.message)
}

// ── cimomet-v2 (SOLO LECTURA — nunca se escribe en esa base) ───────────
// OTs vigentes = ni archivadas ni con el cuadro de horas archivado.

export async function cargarCargaOts() {
  if (!cimometV2) throw new Error('Falta configurar la conexión a cimomet-v2')

  const { data: ots, error: eOts } = await cimometV2
    .from('ots')
    .select('id, numero, proyecto:proyectos(nombre, cliente:clientes(nombre))')
    .eq('archivada', false)
    .eq('horas_archivada', false)
  if (eOts) throw eOts

  const ids = (ots || []).map((o) => o.id)
  if (!ids.length) return { ots: [], presupuestadas: [], realizadas: [] }

  const [pres, real] = await Promise.all([
    cimometV2.from('horas_presupuestadas').select('ot_id,nombre,hs_cot,hs_manual,orden').in('ot_id', ids),
    cimometV2.from('horas_realizadas').select('ot_id,nombre_operacion,hs_acumuladas').in('ot_id', ids),
  ])
  if (pres.error) throw pres.error
  if (real.error) throw real.error

  return {
    ots: ots.map((o) => ({
      id: o.id,
      numero: o.numero,
      proyecto: o.proyecto?.nombre || '',
      cliente: o.proyecto?.cliente?.nombre || '',
    })),
    presupuestadas: pres.data || [],
    realizadas: real.data || [],
  }
}
