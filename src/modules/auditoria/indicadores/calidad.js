import { UMBRALES } from './umbrales'

// Calidad sobre las OT activas.
//   Tasa de rechazo = cambios a "rechazado" / (aprobados + rechazados + parciales)
//   en historial_inspecciones (CD/AP/PINT) e historial_inspecciones_end (END).
//   Retrabajo = unidades que tuvieron un rechazo y después se aprobaron.
//   Pendientes = inspecciones hoy en "pending" (kg esperando a Calidad).
//   Por soldador = rechazos AP/END de piezas que esa persona tenía asignadas
//   en soldadura antes de la inspección (asignaciones existen desde nov-2026).

export const PROCESOS_CALIDAD = [
  { codigo: 'cd', label: 'CD (post armado)' },
  { codigo: 'ap', label: 'AP (post soldadura)' },
  { codigo: 'pint', label: 'PINT (post pintura)' },
]

const RESULTADOS = new Set(['approved', 'rejected', 'partial'])

function estadoTasa(t) {
  if (t == null) return 'neutro'
  if (t >= UMBRALES.rechazoCritico) return 'critico'
  if (t >= UMBRALES.rechazoAlerta) return 'alerta'
  return 'bien'
}

function tasa(eventos) {
  const r = eventos.filter((e) => RESULTADOS.has(e.nuevo))
  const rech = r.filter((e) => e.nuevo === 'rejected').length
  return { resultados: r.length, rechazos: rech, tasa: r.length ? rech / r.length : null, estado: estadoTasa(r.length ? rech / r.length : null) }
}

export function analizarCalidad({ prod, calidad, medicion }) {
  const desdeReciente = Date.now() - UMBRALES.diasCalidadReciente * 864e5
  const otDe = (subId) => prod.unidades.get(subId)?.otId

  const porProceso = PROCESOS_CALIDAD.map((p) => {
    const ev = calidad.historial.filter((h) => h.proceso === p.codigo)
    const pendientes = calidad.actuales.filter((i) => i.proceso === p.codigo && i.estado === 'pending')
    const kgPend = pendientes.reduce((s, i) => s + (prod.unidades.get(i.subpiezaId)?.peso || 0), 0)
    const aprobadas = calidad.actuales.some((i) => i.proceso === p.codigo && i.estado === 'approved')
    return {
      ...p,
      // Si nunca hubo un resultado, ese control no se está usando en
      // cimomet-v2 (hoy PINT): sus "pendientes" son solo filas creadas.
      enUso: ev.length > 0 || aprobadas,
      total: tasa(ev),
      reciente: tasa(ev.filter((e) => new Date(e.fecha).getTime() >= desdeReciente)),
      pendientes: pendientes.length,
      kgPendientes: kgPend,
    }
  })

  const porEnd = [...calidad.tiposEnd.values()].map((t) => ({
    ...t,
    ...tasa(calidad.endHistorial.filter((h) => h.tipo === t.id)),
    pendientes: calidad.endActuales.filter((e) => e.tipo === t.id && e.estado === 'pending').length,
  }))

  // Por OT
  const porOt = [...medicion.values()]
    .filter((m) => m.unidades > 0)
    .map((m) => {
      const ev = calidad.historial.filter((h) => otDe(h.subpiezaId) === m.ot.id)
      const evEnd = calidad.endHistorial.filter((h) => otDe(h.subpiezaId) === m.ot.id)
      return { ot: m.ot, ...tasa([...ev, ...evEnd]) }
    })
    .filter((x) => x.resultados > 0)

  // Retrabajo: unidad/proceso con un rechazo y aprobación posterior
  const historialOrdenado = [...calidad.historial, ...calidad.endHistorial.map((e) => ({ ...e, proceso: 'end' + e.tipo }))].sort(
    (a, b) => (a.fecha < b.fecha ? -1 : 1)
  )
  const rechazadas = new Set()
  const retrabajadas = new Set()
  for (const h of historialOrdenado) {
    const k = h.subpiezaId + '|' + h.proceso
    if (h.nuevo === 'rejected') rechazadas.add(k)
    else if (h.nuevo === 'approved' && rechazadas.has(k)) retrabajadas.add(k)
  }
  const kgRetrabajo = [...retrabajadas].reduce((s, k) => s + (prod.unidades.get(Number(k.split('|')[0]))?.peso || 0), 0)
  const abiertas = [...rechazadas].filter((k) => !retrabajadas.has(k)).length

  // Por soldador
  const soldPorPieza = new Map()
  prod.asignaciones
    .filter((a) => a.proceso === 'soldadura')
    .forEach((a) => {
      if (!soldPorPieza.has(a.pieza_id)) soldPorPieza.set(a.pieza_id, [])
      soldPorPieza.get(a.pieza_id).push(a)
    })
  const porSoldador = new Map()
  const eventosSoldadura = [...calidad.historial.filter((h) => h.proceso === 'ap'), ...calidad.endHistorial].filter((e) =>
    RESULTADOS.has(e.nuevo)
  )
  for (const e of eventosSoldadura) {
    const u = prod.unidades.get(e.subpiezaId)
    if (!u) continue
    const t = new Date(e.fecha).getTime()
    const quienes = (soldPorPieza.get(u.piezaId) || []).filter((a) => new Date(a.asignado_en).getTime() <= t)
    for (const pid of new Set(quienes.map((a) => a.personal_id))) {
      const r = porSoldador.get(pid) || { inspecciones: 0, rechazos: 0 }
      r.inspecciones++
      if (e.nuevo === 'rejected') r.rechazos++
      porSoldador.set(pid, r)
    }
  }
  const soldadores = [...porSoldador.entries()]
    .map(([pid, r]) => {
      const p = prod.personal.get(pid)
      const t = r.inspecciones ? r.rechazos / r.inspecciones : null
      return { personal: p, ...r, tasa: t, estado: estadoTasa(t) }
    })
    .sort((a, b) => b.rechazos - a.rechazos || b.inspecciones - a.inspecciones)

  return {
    porProceso,
    porEnd,
    porOt,
    retrabajo: { unidades: retrabajadas.size, kg: kgRetrabajo, rechazosAbiertos: abiertas },
    soldadores,
  }
}
