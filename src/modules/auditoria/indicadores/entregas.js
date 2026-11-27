import { PROCESOS_FABRICACION, cargadoEnVentana } from './avanceOts'
import { UMBRALES } from './umbrales'
import { hoyISO, sumarDias } from '../datos/paginado'

// Pronóstico de terminación de fabricación (armado + soldadura) por OT:
//   pendiente / ritmo de las últimas N semanas = semanas que faltan.
// La OT termina cuando termina el proceso más atrasado.
// Pintura no entra: hoy en cimomet-v2 casi no se carga % de pintura en
// avances_produccion (se controla por lotes), así que no hay ritmo confiable.

function diasEntre(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5)
}

export function pronosticarEntregas(prod, medicion) {
  const hoy = hoyISO()
  const semanasVentana = UMBRALES.diasRitmo / 7
  const cargado = cargadoEnVentana(prod, medicion, UMBRALES.diasRitmo)

  return [...medicion.values()]
    .filter((m) => m.total > 0)
    .map((m) => {
      const porProceso = {}
      let fechaFin = hoy
      let sinRitmo = false
      let terminada = true
      for (const p of PROCESOS_FABRICACION) {
        const pendiente = Math.max(0, m.total - m.hecho[p])
        const ritmoSemanal = (cargado.get(m.ot.id)?.[p] || 0) / semanasVentana
        const fraccionPend = m.total ? pendiente / m.total : 0
        let fin = null
        if (fraccionPend < UMBRALES.pendienteTerminado) {
          fin = hoy
        } else {
          terminada = false
          if (ritmoSemanal > 0) {
            fin = sumarDias(hoy, Math.ceil((pendiente / ritmoSemanal) * 7))
            if (fin > fechaFin) fechaFin = fin
          } else {
            sinRitmo = true
          }
        }
        let ritmoNecesario = null
        if (m.ot.fechaComprometida && m.ot.fechaComprometida > hoy && pendiente > 0) {
          ritmoNecesario = pendiente / (diasEntre(hoy, m.ot.fechaComprometida) / 7)
        }
        porProceso[p] = { pendiente, ritmoSemanal, fin, ritmoNecesario }
      }

      const comprometida = m.ot.fechaComprometida
      const vencida = comprometida && comprometida < hoy
      let estado
      if (m.avanceDudoso) estado = { clave: 'neutro', texto: 'Avance sin cargar (Calidad va adelante)' }
      else if (terminada) estado = { clave: 'bien', texto: 'Fabricación terminada' }
      else if (vencida)
        estado = {
          clave: 'critico',
          texto: `Vencida hace ${diasEntre(comprometida, hoy)} días${sinRitmo ? ', sin avance cargado en 4 semanas' : ''}`,
        }
      else if (sinRitmo) estado = { clave: 'critico', texto: 'Sin avance cargado en 4 semanas' }
      else if (!comprometida) estado = { clave: 'neutro', texto: 'Sin fecha comprometida' }
      else if (fechaFin > comprometida) estado = { clave: 'critico', texto: `Llega ${diasEntre(comprometida, fechaFin)} días tarde` }
      else if (diasEntre(fechaFin, comprometida) < UMBRALES.margenEntregaDias) estado = { clave: 'alerta', texto: 'Ajustada' }
      else estado = { clave: 'bien', texto: 'En plazo' }

      return {
        ot: m.ot,
        medida: m.medida,
        total: m.total,
        pct: m.pct,
        porProceso,
        avanceDudoso: m.avanceDudoso,
        fechaEstimada: terminada || sinRitmo || m.avanceDudoso ? null : fechaFin,
        estado,
      }
    })
}
