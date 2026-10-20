// Fechas siempre en hora local ('YYYY-MM-DD'). No se usa toISOString():
// en Argentina (UTC-3) después de las 21 h devuelve el día siguiente.

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

export function isoDia(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function hoyISO() {
  return isoDia(new Date())
}

export function periodoDe(fechaISO) {
  return fechaISO.slice(0, 7)
}

export function periodoActual() {
  return periodoDe(hoyISO())
}

export function sumarMeses(periodo, n) {
  const [anio, mes] = periodo.split('-').map(Number)
  const d = new Date(anio, mes - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function mesesDesde(periodo, cantidad) {
  return Array.from({ length: cantidad }, (_, i) => sumarMeses(periodo, i))
}

export function fmtPeriodo(periodo) {
  const [anio, mes] = periodo.split('-').map(Number)
  return `${MESES[mes - 1]} ${anio}`
}

export function fmtPeriodoCorto(periodo) {
  const [anio, mes] = periodo.split('-').map(Number)
  return `${MESES_CORTOS[mes - 1]} ${String(anio).slice(2)}`
}

export function fmtFecha(fechaISO) {
  const [anio, mes, dia] = fechaISO.split('-').map(Number)
  return `${DIAS_CORTOS[new Date(anio, mes - 1, dia).getDay()]} ${dia}/${mes}/${anio}`
}

export function diaSemana(fechaISO) {
  const [anio, mes, dia] = fechaISO.split('-').map(Number)
  return new Date(anio, mes - 1, dia).getDay()
}

export function diasDelMes(periodo) {
  const [anio, mes] = periodo.split('-').map(Number)
  const ultimo = new Date(anio, mes, 0).getDate()
  return Array.from({ length: ultimo }, (_, i) => `${periodo}-${String(i + 1).padStart(2, '0')}`)
}

// Lunes a viernes que no son feriado — el pedido es planificar sobre la
// semana hábil; los sábados se manejan aparte como operativos.
export function esDiaHabil(fechaISO, feriadosSet) {
  const d = diaSemana(fechaISO)
  return d >= 1 && d <= 5 && !feriadosSet.has(fechaISO)
}

export function diasHabilesDelMes(periodo, feriadosSet) {
  return diasDelMes(periodo).filter((f) => esDiaHabil(f, feriadosSet))
}

export function feriadosHabilesDelMes(periodo, feriados) {
  return feriados.filter((f) => periodoDe(f.fecha) === periodo && diaSemana(f.fecha) >= 1 && diaSemana(f.fecha) <= 5)
}

// Días hábiles desde mañana en adelante, hasta `hastaPeriodo` inclusive.
export function diasHabilesDesdeManana(hastaPeriodo, feriadosSet) {
  const dias = []
  const d = new Date()
  d.setDate(d.getDate() + 1)
  for (;;) {
    const iso = isoDia(d)
    if (periodoDe(iso) > hastaPeriodo) break
    if (esDiaHabil(iso, feriadosSet)) dias.push(iso)
    d.setDate(d.getDate() + 1)
  }
  return dias
}
