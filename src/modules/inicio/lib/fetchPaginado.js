// Copia propia del módulo (CLAUDE.md §6: no importar código de otro módulo).
const TAMANO_PAGINA = 1000

// PostgREST corta en silencio a 1000 filas aunque se pida más — se pagina
// con .range() hasta que una página vuelve incompleta. `armarConsulta`
// recibe (desde, hasta) y devuelve la consulta ya filtrada y ordenada.
export async function fetchTodasLasFilas(armarConsulta) {
  let desde = 0
  let todas = []
  for (;;) {
    const { data, error } = await armarConsulta(desde, desde + TAMANO_PAGINA - 1)
    if (error) throw error
    todas = todas.concat(data || [])
    if (!data || data.length < TAMANO_PAGINA) break
    desde += TAMANO_PAGINA
  }
  return todas
}
