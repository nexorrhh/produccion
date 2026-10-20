import { supabase } from '../../../app/supabaseClient'
import { cimometV2 } from '../../../app/cimometV2Client'
import { fetchTodasLasFilas } from '../lib/fetchPaginado'
import { normPuesto } from '../lib/puestos'
import { isoDia, periodoActual, sumarMeses } from '../lib/calendario'

// Ventana para deducir la jornada de cada persona y meses cerrados para el
// ausentismo histórico. Son ventanas de cálculo, no valores de negocio.
const SEMANAS_JORNADA = 8
const MESES_AUSENTISMO = 3

// ── Legajos Cimomet/Comoing (solo lectura) ──────────────────────────────

export async function cargarEmpleados() {
  const { data, error } = await supabase
    .from('empleados')
    .select('legajo,empresa,apellido_y_nombre,desc_puesto')
    .eq('activo', true)
    .order('apellido_y_nombre')
    .limit(2000)
  if (error) throw error
  return data || []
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

// `periodo` en rrhh_horas_mensual es una columna date ('YYYY-MM-01'), no
// texto 'YYYY-MM'.
export async function cargarMensualReciente() {
  const actual = periodoActual()
  const periodos = Array.from({ length: MESES_AUSENTISMO }, (_, i) => sumarMeses(actual, -(i + 1)) + '-01')
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('rrhh_horas_mensual')
      .select('legajo,empresa,periodo,hs_normales,hs_ausencias')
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
