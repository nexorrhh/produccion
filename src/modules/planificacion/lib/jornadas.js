import { diaSemana } from './calendario'
import { clavePersona } from './puestos'

const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const DIAS_HABILES = [1, 2, 3, 4, 5]

function moda(valores) {
  const conteo = new Map()
  valores.forEach((v) => conteo.set(v, (conteo.get(v) || 0) + 1))
  let mejor = 0
  let mejorN = 0
  conteo.forEach((n, v) => {
    if (n > mejorN || (n === mejorN && v > mejor)) {
      mejor = v
      mejorN = n
    }
  })
  return mejor
}

// Jornada típica de cada persona por día de semana, sacada de lo que Tango
// le espera en rrhh_horas_detalle (moda de los días con jornada > 0), en
// vez de suponer un número fijo. `filas` ya viene filtrado a hs_esperadas>0
// (feriados y vacaciones tienen 0 y no deben arrastrar el promedio).
export function derivarJornadas(filas) {
  const porPersonaFecha = new Map()
  filas.forEach((f) => {
    const clave = clavePersona(f.empresa, f.legajo)
    if (!porPersonaFecha.has(clave)) porPersonaFecha.set(clave, new Map())
    const m = porPersonaFecha.get(clave)
    m.set(f.fecha, (m.get(f.fecha) || 0) + Number(f.hs_esperadas || 0))
  })

  const jornadas = new Map()
  porPersonaFecha.forEach((porFecha, clave) => {
    const porDia = [[], [], [], [], [], [], []]
    porFecha.forEach((hs, fecha) => {
      if (hs > 0) porDia[diaSemana(fecha)].push(Math.round(hs * 2) / 2)
    })
    jornadas.set(clave, porDia.map((vals) => (vals.length ? moda(vals) : 0)))
  })
  return jornadas
}

function modaPorDia(listaJornadas) {
  return [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const vals = listaJornadas.map((j) => j[d]).filter((v) => v > 0)
    return vals.length ? moda(vals) : 0
  })
}

// Para quien no tiene historial (ingreso reciente, o estuvo de licencia
// todo el período): jornada típica de su puesto, o la general.
export function construirResolverJornada(jornadas, empleados) {
  const porPuesto = new Map()
  empleados.forEach((e) => {
    const j = jornadas.get(clavePersona(e.empresa, e.legajo))
    if (!j) return
    if (!porPuesto.has(e.desc_puesto)) porPuesto.set(e.desc_puesto, [])
    porPuesto.get(e.desc_puesto).push(j)
  })
  const tipicaPuesto = new Map()
  porPuesto.forEach((lista, puesto) => tipicaPuesto.set(puesto, modaPorDia(lista)))
  const global = modaPorDia([...jornadas.values()])

  return function resolver(emp) {
    const propia = jornadas.get(clavePersona(emp.empresa, emp.legajo))
    if (propia && horasSemanales(propia) > 0) return { jornada: propia, estimada: false }
    return { jornada: tipicaPuesto.get(emp.desc_puesto) || global, estimada: true }
  }
}

export function horasSemanales(jornada) {
  return DIAS_HABILES.reduce((s, d) => s + (jornada[d] || 0), 0)
}

// [_,9,9,9,9,8,_] → "L–J 9 h · V 8 h"
export function describirJornada(jornada) {
  const tramos = []
  DIAS_HABILES.forEach((d) => {
    const v = jornada[d] || 0
    const ultimo = tramos[tramos.length - 1]
    if (ultimo && ultimo.v === v && ultimo.hasta === d - 1) ultimo.hasta = d
    else tramos.push({ desde: d, hasta: d, v })
  })
  return tramos
    .filter((t) => t.v > 0)
    .map((t) => `${LETRAS[t.desde]}${t.hasta !== t.desde ? '–' + LETRAS[t.hasta] : ''} ${t.v} h`)
    .join(' · ')
}
