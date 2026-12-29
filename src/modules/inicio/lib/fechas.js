// Fechas en hora local ('YYYY-MM-DD'). No se usa toISOString(): en Argentina (UTC-3) después
// de las 21 h devuelve el día siguiente.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function isoDia(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const hoyISO = () => isoDia(new Date())

function aFecha(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

export const diaSemana = (iso) => aFecha(iso).getDay()

export function sumarDias(iso, n) {
  const d = aFecha(iso)
  d.setDate(d.getDate() + n)
  return isoDia(d)
}

export const esDiaHabil = (iso, feriadosSet) => {
  const d = diaSemana(iso)
  return d >= 1 && d <= 5 && !feriadosSet.has(iso)
}

// Los últimos `n` días hábiles hasta hoy inclusive (si hoy es hábil), del más nuevo al más viejo.
export function ultimosDiasHabiles(n, feriadosSet) {
  const dias = []
  for (let f = hoyISO(); dias.length < n; f = sumarDias(f, -1)) {
    if (esDiaHabil(f, feriadosSet)) dias.push(f)
  }
  return dias
}

// "lunes 29/12"
export function fmtDia(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${DIAS[diaSemana(iso)]} ${d}/${m}`
}

// "lun 29/12"
export function fmtDiaCorto(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${DIAS_CORTOS[diaSemana(iso)]} ${d}/${m}`
}

// "sábado 3 de enero"
export function fmtDiaLargo(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${DIAS[diaSemana(iso)]} ${d} de ${MESES[m - 1]}`
}

export function fmtMes(periodo) {
  const [a, m] = periodo.split('-').map(Number)
  return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} ${a}`
}

// Hora local "08:15" de un timestamp.
export function fmtHora(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

// Próximo sábado (hoy incluido si es sábado).
export function proximoSabado() {
  let f = hoyISO()
  while (diaSemana(f) !== 6) f = sumarDias(f, 1)
  return f
}
