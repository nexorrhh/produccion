import { indexarAsignaciones, personasAsignadas } from '../../../app/lib/asignacionesCimometV2'
import { procesoDePuesto } from '../../../app/lib/avanceOperativo'
import { PROCESOS_FABRICACION } from './avanceOts'
import { UMBRALES, estadoPorPuntaje } from './umbrales'
import { diaLocal, hoyISO, sumarDias } from '../datos/paginado'

// ¿Cuánto creerle a los números? Cada indicador da un puntaje 0-100 y el
// índice general es el promedio. Todo se puede calcular con lo que ya hay.

export const claveEmpleado = (legajo, empresa) => String(legajo).trim() + '|' + String(empresa || '').trim().toUpperCase()

// Días hábiles (L-V, sin feriados) hacia atrás desde ayer.
export function diasHabilesAtras(n, feriados, minimo) {
  const out = []
  for (let f = sumarDias(hoyISO(), -1); out.length < n && f >= minimo; f = sumarDias(f, -1)) {
    const dow = new Date(f + 'T00:00:00').getDay()
    if (dow >= 1 && dow <= 5 && !feriados.has(f)) out.push(f)
  }
  return out.reverse()
}

export function calcularConfiabilidad({ prod, horas, rrhh, medicion }) {
  const indicadores = []
  const dias30 = Date.now() - 30 * 864e5

  // 1. Avances con persona asignada
  const idx = indexarAsignaciones(prod.asignaciones)
  let conPersona = 0
  let totalAv = 0
  for (const a of prod.avances) {
    if (!PROCESOS_FABRICACION.includes(a.proceso) || !a.porcentaje) continue
    if (new Date(a.fecha).getTime() < dias30) continue
    const u = prod.unidades.get(a.subpiezaId)
    if (!u) continue
    totalAv++
    const fin = new Date(new Date(a.fecha).setHours(24, 0, 0, 0)).toISOString()
    if (personasAsignadas(idx, u.piezaId, a.proceso, a.fecha, fin).length) conPersona++
  }
  const pAsig = totalAv ? (conPersona / totalAv) * 100 : null
  indicadores.push({
    clave: 'asignacion',
    titulo: 'Avances con responsable asignado',
    puntaje: pAsig,
    valor: totalAv ? `${conPersona} de ${totalAv} unidades` : 'Sin avances en 30 días',
    explicacion:
      'Avances de armado/soldadura de los últimos 30 días que tenían una persona asignada a esa pieza. Sin esto no se puede medir productividad por persona.',
  })

  // 2. Días hábiles con gente de producción trabajando y avance cargado ese día
  const puestoDe = new Map(rrhh.empleados.map((e) => [claveEmpleado(e.legajo, e.empresa), procesoDePuesto(e.desc_puesto)]))
  const habiles = diasHabilesAtras(UMBRALES.diasHabilesConfiabilidad, rrhh.feriados, rrhh.desdeDetalle)
  const conGente = new Set()
  rrhh.detalle.forEach((d) => {
    const p = puestoDe.get(claveEmpleado(d.legajo, d.empresa))
    if (p === 'armado' || p === 'soldadura') conGente.add(d.fecha)
  })
  const conCarga = new Set()
  prod.avances.forEach((a) => {
    if (PROCESOS_FABRICACION.includes(a.proceso) && a.porcentaje) conCarga.add(diaLocal(a.fecha))
  })
  const diasTrabajados = habiles.filter((d) => conGente.has(d))
  const diasSinCarga = diasTrabajados.filter((d) => !conCarga.has(d))
  const pDias = diasTrabajados.length ? ((diasTrabajados.length - diasSinCarga.length) / diasTrabajados.length) * 100 : null
  indicadores.push({
    clave: 'dias',
    titulo: 'Días trabajados con avance cargado',
    puntaje: pDias,
    valor: diasTrabajados.length
      ? `${diasTrabajados.length - diasSinCarga.length} de ${diasTrabajados.length} días hábiles`
      : 'Sin datos de asistencia',
    detalle: diasSinCarga,
    explicacion:
      'Días hábiles en que armadores/soldadores ficharon horas (Tango) y aun así no se cargó ningún avance en cimomet-v2 con fecha de ese día. Ojo: si una unidad se volvió a tocar después, su carga original "se muda" al último día.',
  })

  // 3. Concentración: qué parte del avance de 30 días entró en los 3 días de más carga
  const porDia = new Map()
  let totalKg = 0
  for (const a of prod.avances) {
    if (!PROCESOS_FABRICACION.includes(a.proceso) || !a.porcentaje) continue
    if (new Date(a.fecha).getTime() < dias30) continue
    const u = prod.unidades.get(a.subpiezaId)
    const m = u && medicion.get(u.otId)
    if (!m || m.medida !== 'kg') continue
    const kg = (u.peso * a.porcentaje) / 100
    totalKg += kg
    const d = diaLocal(a.fecha)
    porDia.set(d, (porDia.get(d) || 0) + kg)
  }
  const top3 = [...porDia.values()].sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0)
  const concentracion = totalKg ? top3 / totalKg : null
  // 3 de ~20 días hábiles = 15% sería carga pareja; 100% = todo de golpe.
  const pConc = concentracion == null ? null : Math.max(0, Math.min(100, ((1 - concentracion) / 0.85) * 100))
  indicadores.push({
    clave: 'concentracion',
    titulo: 'Carga pareja (no "de golpe")',
    puntaje: pConc,
    valor: concentracion == null ? 'Sin datos' : `${Math.round(concentracion * 100)}% del avance entró en solo 3 días`,
    explicacion:
      'Si casi todo el avance del mes se carga en pocos días, se está cargando a destiempo: los tableros diarios y de operativos no reflejan cuándo se hizo el trabajo.',
  })

  // 4. Frescura de las horas
  const ultima = horas.ultimaCarga?.fecha_carga
  const diasHoras = ultima ? Math.floor((Date.now() - new Date(ultima).getTime()) / 864e5) : null
  const pHoras =
    diasHoras == null ? null : diasHoras <= UMBRALES.horasDiasOk ? 100 : diasHoras <= UMBRALES.horasDiasRegular ? 60 : 20
  indicadores.push({
    clave: 'horas',
    titulo: 'Horas por OT al día',
    puntaje: pHoras,
    valor: diasHoras == null ? 'Nunca se importaron' : `Última importación hace ${diasHoras} días`,
    explicacion:
      'Las horas por OT (Capataz) se importan a mano en cimomet-v2. Si están viejas, el control de horas vs avance compara horas de hace días con avance de hoy.',
  })

  // 5. Datos maestros de las OT activas
  const otsConMedida = [...medicion.values()].filter((m) => m.unidades > 0)
  const checks = otsConMedida.map((m) => ({
    ot: m.ot,
    fecha: !!m.ot.fechaComprometida,
    peso: m.medida === 'kg',
    horasCot: horas.presupuestadas.some((h) => h.ot_id === m.ot.id && (Number(h.hs_cot) || Number(h.hs_manual))),
    cotizacion: horas.cotizacionesOt.some((c) => String(c.ot).trim() === m.ot.numero),
  }))
  const totalChecks = checks.length * 4
  const okChecks = checks.reduce((s, c) => s + [c.fecha, c.peso, c.horasCot, c.cotizacion].filter(Boolean).length, 0)
  indicadores.push({
    clave: 'maestros',
    titulo: 'OT con datos completos',
    puntaje: totalChecks ? (okChecks / totalChecks) * 100 : null,
    valor: `${okChecks} de ${totalChecks} datos cargados`,
    detalle: checks,
    explicacion:
      'Para cada OT activa: fecha comprometida, pesos de las piezas, horas cotizadas y cotización comercial vinculada (campo "OT" en el tablero comercial).',
  })

  // 6. Coherencia: Calidad no puede ir por delante de producción
  const dudosas = otsConMedida.filter((m) => m.avanceDudoso)
  indicadores.push({
    clave: 'coherencia',
    titulo: 'Avance coherente con Calidad',
    puntaje: otsConMedida.length ? ((otsConMedida.length - dudosas.length) / otsConMedida.length) * 100 : null,
    valor: dudosas.length ? `Sin cargar: ${dudosas.map((m) => m.ot.etiqueta).join(', ')}` : 'Todas las OT coherentes',
    detalle: dudosas.map((m) => m.ot),
    explicacion:
      'OT donde Calidad ya inspeccionó bastante más de lo que figura armado o soldado. Quiere decir que el avance de producción de esa OT no se carga: sus pronósticos y desvíos de horas no se calculan.',
  })

  const validos = indicadores.filter((i) => i.puntaje != null)
  const general = validos.length ? validos.reduce((s, i) => s + i.puntaje, 0) / validos.length : null
  indicadores.forEach((i) => (i.estado = estadoPorPuntaje(i.puntaje)))
  return { general, estado: estadoPorPuntaje(general), indicadores }
}
