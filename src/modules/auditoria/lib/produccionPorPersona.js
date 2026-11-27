// Lógica pura (sin Supabase) para atribuir avances de Armado/Soldadura a
// las personas asignadas y armar los indicadores del día.
//
// Modelo de cimomet-v2 (verificado contra la base real, 25/11/2026):
//   - piezas: una "posición" (pos) con qty unidades y peso_unit kg c/u.
//   - subpiezas: una fila por UNIDAD de la pieza (count = qty).
//   - avances_produccion: % actual por (subpieza, proceso).
//   - asignaciones: (pieza_id, proceso 'armado'|'soldadura', personal_id,
//     asignado_en, quitado_en) — quién quedó a cargo de esa tarea.
//
// Regla de atribución: un avance hecho en el instante t se le acredita a
// las personas con una asignación de esa pieza/proceso vigente en t
// (asignado_en <= t y sin quitar, o quitada después de t). Si no había
// ninguna vigente, se toma la que se haya cargado más tarde ESE MISMO DÍA y
// siga vigente (caso "primero marco el avance y después asigno"). Si son
// varias personas a la vez, los kilos se reparten en partes iguales.
//
// Kilos de un avance = peso_unit × (porcentaje_nuevo − porcentaje_anterior) / 100.
// Ej: hoy 0→50 en una pieza de 200 kg = 100 kg; mañana 50→100 = otros 100 kg.
// Sin historial (porcentaje_anterior desconocido) solo se cuentan los kilos
// de lo que llegó a 100% ese día — ver useProduccionDia.js.

import { indexarAsignaciones, personasAsignadas } from '../../../app/lib/asignacionesCimometV2'

export const PROCESOS_PRODUCCION = ['armado', 'soldadura']

const SIN_ASIGNAR = 'sin_asignar'

// cambio: { subpiezaId, proceso, fecha, anterior (null si se desconoce), nuevo, pieza }
// pieza: { id, ot_id, pos, denom, peso_unit }
export function kilosDelCambio(c) {
  const peso = Number(c.pieza?.peso_unit) || 0
  if (c.anterior == null) return c.nuevo === 100 ? peso : 0
  return (peso * (c.nuevo - c.anterior)) / 100
}

// Devuelve:
//   grupos:   un renglón por (pieza, proceso) para las tarjetas del día.
//   resumen:  un renglón por (persona, proceso) con los indicadores.
export function armarProduccionDelDia({ cambios, asignaciones, finDia }) {
  const idx = indexarAsignaciones(asignaciones)
  const grupos = new Map()
  const resumen = new Map()

  for (const c of cambios) {
    if (!c.pieza) continue
    if (c.anterior != null && c.anterior === c.nuevo) continue
    if (c.anterior == null && !c.nuevo) continue // alta en 0% o sin dato: no es trabajo

    const kg = kilosDelCambio(c)
    const termino = c.nuevo === 100 && c.anterior !== 100
    const personas = personasAsignadas(idx, c.pieza.id, c.proceso, c.fecha, finDia)
    const quienes = personas.length ? personas : [SIN_ASIGNAR]

    const gk = c.pieza.id + '|' + c.proceso
    if (!grupos.has(gk)) {
      grupos.set(gk, {
        pieza: c.pieza,
        proceso: c.proceso,
        ultimaFecha: c.fecha,
        unidades: new Map(), // subpiezaId -> % final
        terminadas: 0,
        kg: 0,
        personas: new Set(),
      })
    }
    const g = grupos.get(gk)
    if (c.fecha > g.ultimaFecha) g.ultimaFecha = c.fecha
    g.unidades.set(c.subpiezaId, c.nuevo)
    if (termino) g.terminadas++
    g.kg += kg
    quienes.forEach((p) => g.personas.add(p))

    for (const p of quienes) {
      const rk = p + '|' + c.proceso
      if (!resumen.has(rk)) {
        resumen.set(rk, { personalId: p, proceso: c.proceso, unidades: new Set(), piezas: new Set(), terminadas: 0, kg: 0 })
      }
      const r = resumen.get(rk)
      r.unidades.add(c.subpiezaId)
      r.piezas.add(c.pieza.id)
      if (termino) r.terminadas += 1 // unidades en las que participó (los kg sí se reparten)
      r.kg += kg / quienes.length
    }
  }

  return { grupos: [...grupos.values()], resumen: [...resumen.values()] }
}

export function esSinAsignar(personalId) {
  return personalId === SIN_ASIGNAR
}
