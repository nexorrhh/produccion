import { UMBRALES } from './umbrales'

// Horas cotizadas vs reales vs avance físico, por OT y proceso.
//
// Idea ("valor ganado" en horas): si una OT consumió el 88% de las horas
// cotizadas de armado pero tiene 72% de avance físico, va 16 puntos por
// encima de lo presupuestado y va a terminar con más horas de las cotizadas.
//
// Nombres de operación de horas_presupuestadas/horas_realizadas (vienen del
// Capataz) que corresponden a cada proceso medido en avances_produccion.
export const OPERACION_PROCESO = {
  'APOYO Y ARMADO': 'armado',
  SOLDADURA: 'soldadura',
  PINTURA: 'pintura',
}

const norm = (s) => String(s || '').trim().toUpperCase()

export function analizarHoras(fotoHoras, medicion) {
  const porOt = new Map()
  const base = () => ({ cot: 0, real: 0 })

  for (const m of medicion.values()) {
    porOt.set(m.ot.id, { m, total: base(), procesos: { armado: base(), soldadura: base(), pintura: base() }, operaciones: new Map() })
  }
  const op = (o, nombre) => {
    if (!o.operaciones.has(nombre)) o.operaciones.set(nombre, base())
    return o.operaciones.get(nombre)
  }
  for (const h of fotoHoras.presupuestadas) {
    const o = porOt.get(h.ot_id)
    if (!o) continue
    const hs = (Number(h.hs_cot) || 0) + (Number(h.hs_manual) || 0)
    o.total.cot += hs
    op(o, norm(h.nombre)).cot += hs
    const p = OPERACION_PROCESO[norm(h.nombre)]
    if (p) o.procesos[p].cot += hs
  }
  for (const h of fotoHoras.realizadas) {
    const o = porOt.get(h.ot_id)
    if (!o) continue
    const hs = Number(h.hs_acumuladas) || 0
    o.total.real += hs
    op(o, norm(h.nombre_operacion)).real += hs
    const p = OPERACION_PROCESO[norm(h.nombre_operacion)]
    if (p) o.procesos[p].real += hs
  }

  const cotizacionDe = (numero) =>
    fotoHoras.cotizacionesOt.find((c) => String(c.ot).trim() === numero && c.adjudicado === 1) ||
    fotoHoras.cotizacionesOt.find((c) => String(c.ot).trim() === numero) ||
    null

  return [...porOt.values()].map(({ m, total, procesos, operaciones }) => {
    const filas = Object.entries(procesos).map(([p, h]) => {
      const avance = m.pct[p] || 0
      const consumido = h.cot ? h.real / h.cot : null
      const desvio = consumido != null ? consumido - avance : null
      const hecho = m.hecho[p] || 0
      return {
        proceso: p,
        cot: h.cot,
        real: h.real,
        consumido,
        avance,
        desvio,
        estado:
          desvio == null || avance === 0 || m.avanceDudoso
            ? 'neutro'
            : desvio > UMBRALES.desvioHorasCritico
              ? 'critico'
              : desvio > UMBRALES.desvioHorasAlerta
                ? 'alerta'
                : 'bien',
        // hs por tonelada: solo tiene sentido en OT medidas en kg
        hsTReal: m.medida === 'kg' && hecho > 0 ? h.real / (hecho / 1000) : null,
        hsTCot: m.medida === 'kg' && m.total > 0 && h.cot ? h.cot / (m.total / 1000) : null,
        // si sigue al mismo rendimiento, cuántas horas va a terminar usando
        proyeccionFinal: avance > 0.05 && !m.avanceDudoso ? h.real / avance : null,
      }
    })
    const cot = cotizacionDe(m.ot.numero)
    return {
      ot: m.ot,
      medida: m.medida,
      avanceDudoso: m.avanceDudoso,
      totalKg: m.totalKg,
      total,
      filas,
      operaciones: [...operaciones.entries()]
        .map(([nombre, h]) => ({ nombre, ...h }))
        .sort((a, b) => b.real + b.cot - (a.real + a.cot)),
      cotizacion: cot,
      montoPorTonelada:
        cot?.monto_adjudicado && m.medida === 'kg' && m.totalKg > 0 ? cot.monto_adjudicado / (m.totalKg / 1000) : null,
    }
  })
}

// Rendimiento global de planta (hs reales / t hechas) por proceso, sumando
// todas las OT activas medidas en kg. Lo usan Personal y Operativos.
export function rendimientoGlobal(analisis) {
  const out = {}
  for (const p of ['armado', 'soldadura']) {
    let hs = 0
    let kg = 0
    let hsCot = 0
    let kgTot = 0
    for (const a of analisis) {
      if (a.medida !== 'kg') continue
      const f = a.filas.find((x) => x.proceso === p)
      // Sin horas cotizadas suele ser una OT con datos incompletos (ej. pesos
      // sin cargar) que distorsiona el promedio: queda afuera.
      if (!f || !f.real || !f.avance || !f.cot) continue
      hs += f.real
      kg += f.avance * a.totalKg
      hsCot += f.cot
      kgTot += a.totalKg
    }
    out[p] = {
      hsPorTonelada: kg > 0 ? hs / (kg / 1000) : null,
      hsPorToneladaCot: kgTot > 0 && hsCot > 0 ? hsCot / (kgTot / 1000) : null,
    }
  }
  return out
}
