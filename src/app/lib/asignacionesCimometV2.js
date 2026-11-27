// Regla compartida (Auditoría y Operativos) para saber quién estaba a cargo
// de una pieza/proceso de cimomet-v2 en un momento dado. Lógica pura, sin
// Supabase.
//
// Tabla `asignaciones` de cimomet-v2 (verificada 25/11/2026): pieza_id,
// proceso ('armado'|'soldadura'), personal_id, asignado_en, quitado_en.
//
// Vigente en t = asignado_en <= t y (sin quitar o quitada después de t).
// Si no había ninguna vigente, se toma la que se cargó más tarde dentro de
// `hasta` y sigue vigente (caso "primero marco el avance y después asigno").

function ms(f) {
  return f ? new Date(f).getTime() : null
}

// Map "piezaId|proceso" -> asignaciones.
export function indexarAsignaciones(asignaciones) {
  const idx = new Map()
  for (const a of asignaciones) {
    const k = a.pieza_id + '|' + a.proceso
    if (!idx.has(k)) idx.set(k, [])
    idx.get(k).push(a)
  }
  return idx
}

export function personasAsignadas(idx, piezaId, proceso, fecha, hasta) {
  const lista = idx.get(piezaId + '|' + proceso) || []
  const t = ms(fecha)
  const vigentes = lista.filter((a) => ms(a.asignado_en) <= t && (!a.quitado_en || ms(a.quitado_en) > t))
  if (vigentes.length) return vigentes.map((a) => a.personal_id)
  const fin = ms(hasta)
  return lista
    .filter((a) => ms(a.asignado_en) > t && ms(a.asignado_en) < fin && !a.quitado_en)
    .map((a) => a.personal_id)
}
