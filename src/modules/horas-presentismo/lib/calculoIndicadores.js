// Mismas fórmulas que presentismo-indicadores.js de Tablero_RRHH
// (calcularGrupo), confirmadas en la exploración del código original.

// % días: no es días_presentes / días_laborables — días_laborables
// incluye vacaciones/feriado, que no deben penalizar el presentismo.
export function pctPresentismo(fila) {
  const base = (fila.dias_presentes || 0) + (fila.dias_ausentes_nojust || 0)
  return base > 0 ? (fila.dias_presentes / base) * 100 : null
}

// Vacaciones trabajadas (HS VAC) se guardan aparte en hs_vac_trabajadas /
// hs_vac_esperadas y cuentan como horas normales (son horas que se
// pagaron) — mismo criterio que hsTrabajadas() de Tablero_RRHH. Sobre una
// fila ya sumada por sumarFilasMensual() no hay columnas hs_vac_*, así que
// suman 0 y no se cuentan dos veces.
export function hsNormales(fila) {
  return Number(fila.hs_normales || 0) + Number(fila.hs_vac_trabajadas || 0)
}

export function hsEsperadas(fila) {
  return Number(fila.hs_esperadas || 0) + Number(fila.hs_vac_esperadas || 0)
}

export function pctCumplimientoHoras(fila) {
  const esp = hsEsperadas(fila)
  return esp > 0 ? (hsNormales(fila) / esp) * 100 : null
}

export function pctAusentismo(fila) {
  const base = hsNormales(fila) + (fila.hs_ausencias || 0)
  return base > 0 ? (fila.hs_ausencias / base) * 100 : 0
}

// Tipos de hora del detalle diario que componen las extras al 50% —
// mismos que EXT50_TIPOS de Tablero_RRHH.
const TIPOS_EXT50 = new Set(['HSEXT', 'HSEXT50', 'HS 50 VAC'])

// Extras al 50% desglosadas en "en semana" vs "sábados" a partir del
// detalle diario (rrhh_horas_detalle), igual que desgloseExt50() de
// Tablero_RRHH: el total de extras 50% que se muestra ES semana + sábados,
// así el número de arriba siempre cierra con el desglose y coincide con
// el que muestra Tablero_RRHH.
export function desgloseExt50(horasDetalle, legajosSet, periodo) {
  let semana = 0
  let sabado = 0
  horasDetalle.forEach((d) => {
    if (!TIPOS_EXT50.has(d.tipo_hora)) return
    if (!legajosSet.has(String(d.legajo))) return
    if (periodo && d.periodo !== periodo) return
    const horas = Number(d.hs_trabajadas || 0)
    if (new Date(d.fecha + 'T00:00:00').getDay() === 6) sabado += horas
    else semana += horas
  })
  return { semana: Math.round(semana), sabado: Math.round(sabado) }
}

export function colorAusentismo(pct) {
  if (pct < 5) return 'var(--green)'
  if (pct < 8) return 'var(--amber)'
  return 'var(--red)'
}

// Índice de puntualidad: 1 - (días con al menos un incidente de
// tardanza/salida anticipada) / días presentes. `diasConIncidente` ya
// viene deduplicado por día (un día con ambos eventos cuenta una vez).
export function pctPuntualidad(diasPresentes, diasConIncidente) {
  return diasPresentes > 0 ? ((diasPresentes - diasConIncidente) / diasPresentes) * 100 : null
}

// Suma los totales de un conjunto de filas de rrhh_horas_mensual (ya
// filtradas por período/grupo) — es lo que alimenta los KPIs agregados de
// Indicadores y de Ficha en modo Grupo/Sector.
export function sumarFilasMensual(filas) {
  const acc = {
    hs_esperadas: 0,
    hs_normales: 0,
    hs_extra50: 0,
    hs_extra100: 0,
    hs_ausencias: 0,
    hs_no_justificadas: 0,
    dias_presentes: 0,
    dias_ausentes_nojust: 0,
    dias_laborables: 0,
  }
  filas.forEach((f) => {
    // Mismos criterios que calcularGrupo() de Tablero_RRHH: vacaciones
    // trabajadas/esperadas dentro de normales/esperadas, y ausencias y días
    // solo de quien tenía horas esperadas en el mes (si no, alguien que
    // estuvo todo el mes de vacaciones distorsionaba el ausentismo).
    const conEsperadas = Number(f.hs_esperadas || 0) > 0
    acc.hs_esperadas += hsEsperadas(f)
    acc.hs_normales += hsNormales(f)
    acc.hs_extra50 += Number(f.hs_extra50 || 0)
    acc.hs_extra100 += Number(f.hs_extra100 || 0)
    acc.hs_no_justificadas += Number(f.hs_no_justificadas || 0)
    acc.dias_laborables += Number(f.dias_laborables || 0)
    if (conEsperadas) {
      acc.hs_ausencias += Number(f.hs_ausencias || 0)
      acc.dias_presentes += Number(f.dias_presentes || 0)
      acc.dias_ausentes_nojust += Number(f.dias_ausentes_nojust || 0)
    }
  })
  return acc
}

// Indicadores agregados completos (KPIs) para un conjunto de filas
// mensuales + sus tardanzas/salidas del mismo período. Con `horasDetalle`
// las extras al 50% salen del detalle diario (desglose semana/sábados,
// como Tablero_RRHH); sin él, del acumulado mensual.
export function calcularIndicadores(filasMensual, filasTardanzas, horasDetalle) {
  const tot = sumarFilasMensual(filasMensual)
  if (horasDetalle) {
    const legajos = new Set(filasMensual.map((f) => String(f.legajo)))
    const periodos = new Set(filasMensual.map((f) => f.periodo))
    const periodo = periodos.size === 1 ? [...periodos][0] : null
    const ext50 = desgloseExt50(horasDetalle, legajos, periodo)
    tot.ext50Semana = ext50.semana
    tot.ext50Sabado = ext50.sabado
    tot.hs_extra50 = ext50.semana + ext50.sabado
  }
  // Total = los mismos valores redondeados que muestran las tarjetas del
  // desglose, así la suma cierra a la vista.
  tot.hs_totales = Math.round(tot.hs_normales) + Math.round(tot.hs_extra50) + Math.round(tot.hs_extra100)
  const diasConIncidentePorPersona = new Map()
  filasTardanzas
    .filter((t) => t.tipo === 'tarde' || t.tipo === 'temprano')
    .forEach((t) => {
      const clave = t.empresa + '|' + t.legajo + '|' + t.fecha
      diasConIncidentePorPersona.set(clave, true)
    })

  return {
    ...tot,
    pctPresentismo: pctPresentismo(tot),
    pctCumplimiento: pctCumplimientoHoras(tot),
    pctAusentismo: pctAusentismo(tot),
    pctPuntualidad: pctPuntualidad(tot.dias_presentes, diasConIncidentePorPersona.size),
    cantTardanzas: filasTardanzas.filter((t) => t.tipo === 'tarde').length,
    cantSalidasAnticipadas: filasTardanzas.filter((t) => t.tipo === 'temprano').length,
  }
}

export function fmtPct(v) {
  return v === null || v === undefined || Number.isNaN(v) ? '—' : Math.round(v) + '%'
}

// Porcentaje con un decimal y coma (98,2%), como los KPIs de Tablero_RRHH.
export function fmtPct1(v) {
  return v === null || v === undefined || Number.isNaN(v)
    ? '—'
    : v.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'
}

// Horas enteras con separador de miles argentino (12.057).
export function fmtHorasEnteras(v) {
  return Math.round(Number(v) || 0).toLocaleString('es-AR')
}

export function fmtHoras(v) {
  return (Number(v) || 0).toFixed(1)
}
