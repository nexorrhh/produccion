import { supabase } from '../../../app/supabaseClient'
import { fetchTodasLasFilas } from '../lib/fetchPaginado'
import { hoyISO, sumarDias } from '../lib/fechas'

// Todo de solo lectura: Inicio resume lo que se carga en otros módulos y en Tablero_RRHH.

// Días hábiles que se miran en el chequeo del día (hoy + los anteriores).
export const DIAS_CHEQUEO = 6

// ── Chequeo del día (lo carga RRHH en Tablero_RRHH → Novedades → Chequeo del día) ──
export async function cargarChequeos() {
  const desde = sumarDias(hoyISO(), -14)
  return fetchTodasLasFilas((a, b) =>
    supabase
      .from('rrhh_chequeo_diario')
      .select('fecha,legajo,empresa,apellido_y_nombre,desc_puesto,tipo,estado,ficho,hora_llegada,tarde,motivo,revisado_por,actualizado_en')
      .gte('fecha', desde)
      .order('id')
      .range(a, b)
  )
}

// Quienes no fichan y por eso no entran en el chequeo (hoy, Gerencia). Se edita en
// Tablero_RRHH → Horas y Presentismo → Parametrización.
export async function cargarExentosFichada() {
  const { data, error } = await supabase.from('rrhh_fichadas_exentos').select('nombre,motivo').order('nombre')
  if (error) throw error
  return data || []
}

export async function cargarFeriados() {
  const { data, error } = await supabase.rpc('produccion_listar_feriados')
  if (error) throw error
  return data || []
}

// ── Operativos ──────────────────────────────────────────────────────────
// El próximo (de hoy en adelante) con sus convocados, y el resumen de asistencia de los
// últimos ya hechos (v_resumen_fecha, la misma vista que usa Análisis de Operativos).
export async function cargarOperativos() {
  const hoy = hoyISO()
  const [proximos, resumen] = await Promise.all([
    supabase
      .from('citaciones')
      .select('id,fecha,tipo,estado,creado_por_nombre,validado_por_nombre,comentario_rechazo,citacion_detalle(situacion,turno_manana,turno_tarde)')
      .gte('fecha', hoy)
      .order('fecha')
      .limit(3),
    supabase.from('v_resumen_fecha').select('*').lt('fecha', hoy).order('fecha', { ascending: false }).limit(4),
  ])
  if (proximos.error) throw proximos.error
  if (resumen.error) throw resumen.error
  return { proximos: proximos.data || [], ultimos: resumen.data || [] }
}

// ── Horas sin OT del mes (Capataz; la lista de puestos es la de Planificación → Horas sin OT) ──
// Trae el mes en curso y el anterior: a principio de mes Capataz todavía no tiene el mes en
// curso, y entonces se muestra el último cargado.
export async function cargarHorasSinOt() {
  const [a, m] = hoyISO().split('-').map(Number)
  const anterior = new Date(a, m - 2, 1)
  const desde = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}-01`
  const [filas, empleados, clasif, puestos] = await Promise.all([
    fetchTodasLasFilas((a, b) =>
      supabase
        .from('horas_ot_detalle')
        .select('periodo,legajo,empresa,operacion,ot,horas,anomalo')
        .gte('periodo', desde)
        .order('id')
        .range(a, b)
    ),
    fetchTodasLasFilas((a, b) => supabase.from('empleados').select('legajo,empresa,desc_puesto').order('id').range(a, b)),
    supabase.from('rrhh_puestos_config').select('desc_puesto,tipo'),
    supabase.rpc('produccion_listar_puestos_sin_ot'),
  ])
  if (clasif.error) throw clasif.error
  if (puestos.error) throw new Error('Falta la lista de puestos que no cargan OT (migración 0019): ' + puestos.error.message)
  return {
    filas,
    empleados,
    clasif: clasif.data || [],
    puestosSinOt: (puestos.data || []).filter((p) => p.activo).map((p) => p.puesto),
  }
}
