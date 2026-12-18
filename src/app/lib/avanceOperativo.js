// Análisis PRELIMINAR de cuánto avanzó cada OT alrededor de un operativo
// (sábado/domingo/feriado), cruzando la citación de este panel con los
// avances cargados en cimomet-v2. Lógica pura, sin Supabase.
//
// Limitación de fondo (verificada 25/11/2026): cimomet-v2 guarda solo el
// ÚLTIMO % de cada unidad (avances_produccion) y cuándo se tocó, no cada
// cambio. Entonces "avance de un día" = estado actual de las unidades cuya
// última carga cayó ese día. Además el avance no se carga el mismo día en que
// se hace (lo del sábado puede aparecer el martes), por eso se compara una
// semana antes contra los días siguientes al operativo, no viernes vs lunes.
//
// La medida es "% de la OT": kg de la unidad × % cargado / kg totales de la
// OT. Si la OT no tiene pesos cargados, se usa cantidad de unidades.

import { indexarAsignaciones, personasAsignadas } from './asignacionesCimometV2'

export const PROCESOS = [
  { codigo: 'armado', label: 'Armado' },
  { codigo: 'soldadura', label: 'Soldadura' },
  { codigo: 'pintura', label: 'Pintura' },
]

const DIAS_DESPUES = 7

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

function esDiaHabil(fechaISO) {
  const dow = new Date(fechaISO + 'T00:00:00').getDay()
  return dow >= 1 && dow <= 5
}

// Días que muestra el análisis: los 5 hábiles anteriores al operativo, el
// operativo y hasta DIAS_DESPUES días después (sin pasar de hoy).
export function ventanaDelOperativo(fechaOp, hoy) {
  const antes = []
  for (let f = sumarDias(fechaOp, -1); antes.length < 5; f = sumarDias(f, -1)) {
    if (esDiaHabil(f)) antes.unshift(f)
  }
  const despues = []
  for (let i = 0; i <= DIAS_DESPUES; i++) {
    const f = sumarDias(fechaOp, i)
    if (f > hoy) break
    despues.push(f)
  }
  const dias = []
  for (let f = antes[0]; f <= despues[despues.length - 1]; f = sumarDias(f, 1)) dias.push(f)
  return { antes, despues, dias }
}

// "596 - AESA" -> "596"
export function numeroDeOt(texto) {
  return String(texto || '').split('-')[0].trim()
}

export function procesoDePuesto(puesto) {
  const p = String(puesto || '').toLowerCase()
  if (p.includes('arma')) return 'armado'
  if (p.includes('sold')) return 'soldadura'
  if (p.includes('pint')) return 'pintura'
  return null
}

function normalizar(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .trim()
}

// Citado (legajo + nombre) -> persona de cimomet-v2. Por legajo; si hay más
// de uno con ese legajo, desempata por el primer apellido.
export function buscarPersonal(personalPorLegajo, legajo, nombre) {
  const candidatos = personalPorLegajo.get(String(legajo)) || []
  if (candidatos.length <= 1) return candidatos[0] || null
  const ap = normalizar(nombre).split(' ')[0]
  return candidatos.find((p) => normalizar(p.nombre).split(' ')[0] === ap) || null
}

// Arma el análisis de UNA OT.
//   unidades: Map subpiezaId -> { piezaId, peso }
//   avances:  [{ subpiezaId, proceso, porcentaje, fecha }] de esas unidades
//   citados:  [{ nombre, puesto, situacion, personal }] citados a esa OT
export function analizarOt({ unidades, avances, asignaciones, citados, ventana }) {
  const usarKg = [...unidades.values()].some((u) => u.peso > 0)
  const base = [...unidades.values()].reduce((s, u) => s + (usarKg ? u.peso : 1), 0) || 1
  const aporte = (u, porcentaje) => ((usarKg ? u.peso : 1) * porcentaje) / 100 / base * 100

  const estadoActual = {}
  const porDia = new Map(ventana.dias.map((d) => [d, {}]))
  PROCESOS.forEach((p) => (estadoActual[p.codigo] = 0))

  for (const a of avances) {
    const u = unidades.get(a.subpiezaId)
    if (!u || !a.porcentaje) continue
    estadoActual[a.proceso] = (estadoActual[a.proceso] || 0) + aporte(u, a.porcentaje)
    const dia = porDia.get(diaLocal(a.fecha))
    if (!dia) continue
    dia[a.proceso] ??= { pct: 0, unidades: 0 }
    dia[a.proceso].pct += aporte(u, a.porcentaje)
    dia[a.proceso].unidades += 1
  }

  const dias = ventana.dias.map((fecha) => ({
    fecha,
    esOperativo: fecha === ventana.despues[0],
    habil: esDiaHabil(fecha),
    porProceso: porDia.get(fecha),
  }))

  const diasHabilesDespues = ventana.despues.slice(1).filter(esDiaHabil).length
  const comparativa = {}
  for (const { codigo } of PROCESOS) {
    const suma = (lista) => lista.reduce((s, f) => s + (porDia.get(f)?.[codigo]?.pct || 0), 0)
    const antesTotal = suma(ventana.antes)
    const antesProm = antesTotal / ventana.antes.length
    const despuesTotal = suma(ventana.despues)
    comparativa[codigo] = {
      antesProm,
      despuesTotal,
      esperado: antesProm * diasHabilesDespues,
      exceso: despuesTotal - antesProm * diasHabilesDespues,
    }
  }

  // Personas: lo cargado DESDE el operativo en piezas que tenían asignadas.
  const idx = indexarAsignaciones(asignaciones)
  const desdeMs = new Date(ventana.despues[0] + 'T00:00:00').getTime()
  const hastaISO = new Date(sumarDias(ventana.despues[ventana.despues.length - 1], 1) + 'T00:00:00').toISOString()
  const hastaMs = new Date(hastaISO).getTime()
  const porPersona = new Map()
  for (const a of avances) {
    if (a.proceso === 'pintura' || !a.porcentaje) continue
    const t = new Date(a.fecha).getTime()
    if (t < desdeMs || t >= hastaMs) continue
    const u = unidades.get(a.subpiezaId)
    if (!u) continue
    for (const pid of personasAsignadas(idx, u.piezaId, a.proceso, a.fecha, hastaISO)) {
      const r = porPersona.get(pid) || { unidades: 0, pct: 0 }
      r.unidades += 1
      r.pct += aporte(u, a.porcentaje)
      porPersona.set(pid, r)
    }
  }

  const personas = citados.map((c) => {
    const pid = c.personal?.id
    const posiciones = pid
      ? new Set(
          asignaciones
            .filter(
              (a) =>
                a.personal_id === pid &&
                new Date(a.asignado_en).getTime() < hastaMs &&
                (!a.quitado_en || new Date(a.quitado_en).getTime() > desdeMs)
            )
            .map((a) => a.pieza_id)
        ).size
      : 0
    const r = (pid && porPersona.get(pid)) || { unidades: 0, pct: 0 }
    return { ...c, encontrado: !!pid, posiciones, unidades: r.unidades, pct: r.pct }
  })

  return { usarKg, base, estadoActual, dias, comparativa, diasHabilesDespues, personas }
}
