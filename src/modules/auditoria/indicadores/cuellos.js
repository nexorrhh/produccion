import { ETAPAS } from './avanceOts'

// Material "en espera" entre etapas: lo que pasó una etapa y todavía no pasó
// la siguiente. Donde más se acumula está el cuello de botella.
// Solo OT medidas en kg (las de unidades no se pueden sumar con el resto).
//
// Etapas sin NINGÚN dato en las OT activas (hoy: Pintura, PINT y Despacho,
// que no se cargan en cimomet-v2) se saltean — si no, todo lo inspeccionado
// aparecería "esperando pintura" y sería un cuello falso.

export function calcularCuellos(medicion) {
  const enKg = [...medicion.values()].filter((m) => m.medida === 'kg' && m.total > 0)
  const conDatos = ETAPAS.filter((e) => enKg.some((m) => m.hecho[e.codigo] > 0))
  const sinDatos = ETAPAS.filter((e) => !conDatos.includes(e))

  const tramos = conDatos.slice(0, -1).map((e, i) => ({ desde: e, hacia: conDatos[i + 1], kg: 0, porOt: [] }))
  for (const m of enKg) {
    tramos.forEach((t) => {
      const espera = Math.max(0, m.hecho[t.desde.codigo] - m.hecho[t.hacia.codigo])
      if (espera > 0) {
        t.kg += espera
        t.porOt.push({ ot: m.ot, kg: espera })
      }
    })
  }
  tramos.forEach((t) => t.porOt.sort((a, b) => b.kg - a.kg))
  const principal = [...tramos].sort((a, b) => b.kg - a.kg)[0] || null
  return { tramos, principal: principal?.kg > 0 ? principal : null, sinDatos }
}
