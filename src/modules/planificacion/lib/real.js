import { clavePersona } from './puestos'

export const SIN_PUESTO = 'Sin puesto en legajos'

// Horas reales por puesto y mes, desde rrhh_horas_mensual (mismas columnas
// que los KPIs de Horas y Presentismo): esperadas = hs_esperadas,
// trabajadas = hs_normales (sin extras). Se agrupa por el puesto que figura
// hoy en `empleados` para cada persona, incluidas las que ya no están
// activas, así el real del mes cuenta a todos los que trabajaron.
export function realPorPuesto(filasMensual, todosEmpleados) {
  const puestoPorClave = new Map(todosEmpleados.map((e) => [clavePersona(e.empresa, e.legajo), e.desc_puesto]))
  const porPuesto = new Map()

  filasMensual.forEach((f) => {
    const puesto = puestoPorClave.get(clavePersona(f.empresa, f.legajo)) || SIN_PUESTO
    const periodo = String(f.periodo).slice(0, 7)
    if (!porPuesto.has(puesto)) porPuesto.set(puesto, new Map())
    const meses = porPuesto.get(puesto)
    const m = meses.get(periodo) || { esperadas: 0, trabajadas: 0 }
    m.esperadas += Number(f.hs_esperadas || 0)
    m.trabajadas += Number(f.hs_normales || 0)
    meses.set(periodo, m)
  })

  return porPuesto
}
