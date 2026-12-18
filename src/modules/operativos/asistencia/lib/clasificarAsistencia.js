import { REGLAS_ASISTENCIA, SITUACION_PRESENTE } from './reglasAsistencia'

const SIN_HISTORIAL = Object.freeze({ estado: 'sin_historial', ausencias: 0, historial: [] })

function estadoPorAusencias(ausencias, reglas) {
  if (ausencias >= reglas.faltasCritico) return 'critico'
  if (ausencias >= reglas.faltasRegular) return 'regular'
  return 'ok'
}

// filas: [{ legajo, empresa, situacion, fecha, tipo }] — solo citaciones
// ANTERIORES a la que se está armando y con asistencia ya marcada
// (Presente / Ausente).
// Devuelve { 'legajo|empresa': { estado, ausencias, historial } }, con el
// historial ordenado de la más vieja a la más reciente (así se lee de
// izquierda a derecha: ✕ ✕ ✓ = faltó las dos primeras y vino la última).
export function clasificarAsistencia(filas, reglas = REGLAS_ASISTENCIA) {
  const porPersona = new Map()
  for (const f of filas) {
    const k = f.legajo + '|' + f.empresa
    if (!porPersona.has(k)) porPersona.set(k, new Map())
    // Una sola marca por fecha, por si la persona quedó dos veces en el
    // mismo operativo.
    porPersona.get(k).set(f.fecha, {
      fecha: f.fecha,
      tipo: f.tipo,
      presente: f.situacion === SITUACION_PRESENTE,
    })
  }

  const resultado = {}
  for (const [k, porFecha] of porPersona) {
    const historial = [...porFecha.values()]
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, reglas.ultimasCitaciones)
      .reverse()
    const ausencias = historial.filter((h) => !h.presente).length
    resultado[k] = { estado: estadoPorAusencias(ausencias, reglas), ausencias, historial }
  }
  return resultado
}

export function asistenciaDe(mapa, k) {
  return (mapa && mapa[k]) || SIN_HISTORIAL
}

// 'YYYY-MM-DD' → 'DD/MM'
export function fechaCorta(fecha) {
  const [, m, d] = fecha.split('-')
  return d + '/' + m
}
