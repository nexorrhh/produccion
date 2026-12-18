import { indexarAsignaciones, personasAsignadas } from '../../../app/lib/asignacionesCimometV2'
import { procesoDePuesto } from '../../../app/lib/avanceOperativo'
import { PROCESOS_FABRICACION } from './avanceOts'
import { claveEmpleado } from './confiabilidad'
import { UMBRALES } from './umbrales'

// 1. Dependencia: quién hizo el avance de cada proceso (por asignación). Si
//    una sola persona explica gran parte, faltar ella frena el proceso.
export function calcularDependencia(prod, medicion) {
  const desde = Date.now() - UMBRALES.diasDependencia * 864e5
  const idx = indexarAsignaciones(prod.asignaciones)
  const out = {}
  for (const p of PROCESOS_FABRICACION) out[p] = { total: 0, sinAsignar: 0, porPersona: new Map() }

  for (const a of prod.avances) {
    if (!PROCESOS_FABRICACION.includes(a.proceso) || !a.porcentaje) continue
    if (new Date(a.fecha).getTime() < desde) continue
    const u = prod.unidades.get(a.subpiezaId)
    const m = u && medicion.get(u.otId)
    if (!m || m.medida !== 'kg') continue
    const kg = (u.peso * a.porcentaje) / 100
    const d = out[a.proceso]
    d.total += kg
    const fin = new Date(new Date(a.fecha).setHours(24, 0, 0, 0)).toISOString()
    const personas = personasAsignadas(idx, u.piezaId, a.proceso, a.fecha, fin)
    if (!personas.length) {
      d.sinAsignar += kg
      continue
    }
    personas.forEach((pid) => d.porPersona.set(pid, (d.porPersona.get(pid) || 0) + kg / personas.length))
  }

  return Object.fromEntries(
    Object.entries(out).map(([p, d]) => {
      const asignado = d.total - d.sinAsignar
      const ranking = [...d.porPersona.entries()]
        .map(([pid, kg]) => ({ personal: prod.personal.get(pid), kg, share: asignado ? kg / asignado : 0 }))
        .sort((a, b) => b.kg - a.kg)
      let acum = 0
      let n80 = 0
      for (const r of ranking) {
        if (acum >= 0.8) break
        acum += r.share
        n80++
      }
      const top = ranking[0] || null
      return [
        p,
        {
          total: d.total,
          sinAsignar: d.sinAsignar,
          coberturaAsignacion: d.total ? asignado / d.total : null,
          ranking,
          personas: ranking.length,
          n80,
          top,
          estado: !top ? 'neutro' : top.share > UMBRALES.dependenciaAlerta ? 'critico' : n80 <= 3 ? 'alerta' : 'bien',
        },
      ]
    })
  )
}

// 2. Ausentismo traducido a toneladas: horas de ausencia de armadores y
//    soldadores ÷ hs que lleva hacer una tonelada en ese proceso.
export function ausentismoEnToneladas(rrhh, rendimiento) {
  const puestoDe = new Map(rrhh.empleados.map((e) => [claveEmpleado(e.legajo, e.empresa), procesoDePuesto(e.desc_puesto)]))
  const porPeriodo = new Map()
  for (const r of rrhh.mensual) {
    const p = puestoDe.get(claveEmpleado(r.legajo, r.empresa))
    if (p !== 'armado' && p !== 'soldadura') continue
    const k = r.periodo
    if (!porPeriodo.has(k)) porPeriodo.set(k, { periodo: k, armado: { aus: 0, esp: 0, extra: 0 }, soldadura: { aus: 0, esp: 0, extra: 0 } })
    const x = porPeriodo.get(k)[p]
    x.aus += Number(r.hs_ausencias) || 0
    x.esp += Number(r.hs_esperadas) || 0
    x.extra += (Number(r.hs_extra50) || 0) + (Number(r.hs_extra100) || 0)
  }
  return [...porPeriodo.values()]
    .sort((a, b) => (a.periodo < b.periodo ? 1 : -1))
    .map((f) => {
      const t = (p) => {
        const h = rendimiento?.[p]?.hsPorTonelada
        return h ? f[p].aus / h : null
      }
      return {
        ...f,
        toneladas: { armado: t('armado'), soldadura: t('soldadura') },
        pctAusencia: {
          armado: f.armado.esp ? f.armado.aus / f.armado.esp : null,
          soldadura: f.soldadura.esp ? f.soldadura.aus / f.soldadura.esp : null,
        },
      }
    })
}

// 3. Capacidad vs cartera: horas que faltan para terminar lo que ya está
//    adjudicado (OT activas) + lo que se está cotizando, contra las horas
//    que da la dotación actual por mes.
export function capacidadVsCartera({ rrhh, rendimiento, medicion, pipeline }) {
  const activos = rrhh.empleados.filter((e) => e.activo)
  const puestoDe = new Map(activos.map((e) => [claveEmpleado(e.legajo, e.empresa), procesoDePuesto(e.desc_puesto)]))
  const dotacion = { armado: 0, soldadura: 0 }
  activos.forEach((e) => {
    const p = procesoDePuesto(e.desc_puesto)
    if (p in dotacion) dotacion[p]++
  })

  // Horas esperadas del último mes cerrado (no el mes en curso, que es parcial).
  const periodos = [...new Set(rrhh.mensual.map((r) => r.periodo))].sort()
  const mesCerrado = periodos.length > 1 ? periodos[periodos.length - 2] : periodos[0]
  const capacidad = { armado: 0, soldadura: 0 }
  rrhh.mensual.forEach((r) => {
    if (r.periodo !== mesCerrado) return
    const p = puestoDe.get(claveEmpleado(r.legajo, r.empresa))
    if (p in capacidad) capacidad[p] += (Number(r.hs_normales) || 0) + (Number(r.hs_extra50) || 0) + (Number(r.hs_extra100) || 0)
  })

  const pendienteKg = { armado: 0, soldadura: 0 }
  for (const m of medicion.values()) {
    if (m.medida !== 'kg') continue
    for (const p of PROCESOS_FABRICACION) pendienteKg[p] += Math.max(0, m.total - m.hecho[p])
  }

  // Cotizaciones enviadas (estado "Cotizado") sin adjudicar; de cada
  // cotización con revisiones queda solo la última.
  const ultimas = new Map()
  pipeline
    .filter((c) => c.estado_id === 1)
    .forEach((c) => {
      const k = c.cotizacion_original_id || c.id
      const prev = ultimas.get(k)
      if (!prev || (c.revision || 0) >= (prev.revision || 0)) ultimas.set(k, c)
    })
  const abiertas = [...ultimas.values()]
  const dudosas = abiertas.filter((c) => Number(c.toneladas) > UMBRALES.toneladasMaxCotizacion)
  const validas = abiertas.filter((c) => Number(c.toneladas) > 0 && Number(c.toneladas) <= UMBRALES.toneladasMaxCotizacion)
  const sinTonelaje = abiertas.filter((c) => !(Number(c.toneladas) > 0))
  const cotizandoT = validas.reduce((s, c) => s + Number(c.toneladas), 0)
  const escenarioT = cotizandoT * UMBRALES.escenarioAdjudicacion

  const filas = PROCESOS_FABRICACION.map((p) => {
    const hsT = rendimiento?.[p]?.hsPorTonelada
    const hsCartera = hsT ? (pendienteKg[p] / 1000) * hsT : null
    const hsCotizando = hsT ? escenarioT * hsT : null
    return {
      proceso: p,
      dotacion: dotacion[p],
      capacidadMes: capacidad[p],
      // toneladas por mes que da la dotación actual a este rendimiento
      capacidadTMes: hsT ? capacidad[p] / hsT : null,
      hsPorTonelada: hsT,
      pendienteT: pendienteKg[p] / 1000,
      hsCartera,
      mesesCartera: hsCartera != null && capacidad[p] ? hsCartera / capacidad[p] : null,
      hsCotizando,
      mesesCotizando: hsCotizando != null && capacidad[p] ? hsCotizando / capacidad[p] : null,
    }
  })
  return {
    mesCerrado,
    cotizandoT,
    escenario: UMBRALES.escenarioAdjudicacion,
    escenarioT,
    cotizaciones: validas.sort((a, b) => b.toneladas - a.toneladas),
    dudosas,
    sinTonelaje: sinTonelaje.length,
    filas,
  }
}
