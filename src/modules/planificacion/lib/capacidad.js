import { diaSemana } from './calendario'

// Capacidad de cada puesto expresada por día de semana (índice 0–6): la
// suma de la jornada de cada persona activa del puesto. Como la jornada es
// un patrón semanal, la capacidad de cualquier día hábil futuro sale de
// mirar qué día de la semana es — así los feriados se descuentan solos.
export function capacidadPorPuesto({ empleados, resolverJornada, ausentismo, aplicarAusentismo }) {
  const porPuesto = new Map()

  empleados.forEach((e) => {
    const { jornada, estimada } = resolverJornada(e)
    if (!porPuesto.has(e.desc_puesto)) {
      porPuesto.set(e.desc_puesto, { puesto: e.desc_puesto, personas: [], porDiaTeorica: [0, 0, 0, 0, 0, 0, 0] })
    }
    const g = porPuesto.get(e.desc_puesto)
    g.personas.push({ ...e, jornada, estimada })
    jornada.forEach((h, d) => {
      g.porDiaTeorica[d] += h
    })
  })

  porPuesto.forEach((g) => {
    g.ausentismo = aplicarAusentismo ? (ausentismo.porPuesto.get(g.puesto) ?? ausentismo.global) : 0
    g.porDiaDisponible = g.porDiaTeorica.map((h) => h * (1 - g.ausentismo))
    g.personas.sort((a, b) => a.apellido_y_nombre.localeCompare(b.apellido_y_nombre))
  })

  return porPuesto
}

export function horasEnDias(porDia, dias) {
  return dias.reduce((s, f) => s + porDia[diaSemana(f)], 0)
}

export function horasPorSemana(porDia) {
  return porDia[1] + porDia[2] + porDia[3] + porDia[4] + porDia[5]
}
