// Helpers de lectura para Supabase: el REST corta en 1000 filas por request
// y los filtros .in() con miles de ids rompen el largo de la URL.

const PAGINA = 1000
const LOTE_IN = 150

export async function traerTodo(armarQuery) {
  const filas = []
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await armarQuery().range(desde, desde + PAGINA - 1)
    if (error) throw error
    filas.push(...(data || []))
    if (!data || data.length < PAGINA) return filas
  }
}

// Divide ids en lotes y, dentro de cada lote, pagina igual (un lote de 150
// subpiezas × 6 procesos puede pasar de 1000 filas).
export async function traerPorIds(ids, armarQuery, { lote = LOTE_IN, paralelo = 6 } = {}) {
  const unicos = [...new Set(ids)]
  const lotes = []
  for (let i = 0; i < unicos.length; i += lote) lotes.push(unicos.slice(i, i + lote))
  const out = []
  for (let i = 0; i < lotes.length; i += paralelo) {
    const res = await Promise.all(lotes.slice(i, i + paralelo).map((l) => traerTodo(() => armarQuery(l))))
    res.forEach((r) => out.push(...r))
  }
  return out
}

export function diaLocal(ts) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function sumarDias(fechaISO, n) {
  const d = new Date(fechaISO + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return diaLocal(d)
}

export function hoyISO() {
  return diaLocal(new Date())
}
