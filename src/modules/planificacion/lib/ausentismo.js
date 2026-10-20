import { clavePersona } from './puestos'

// Misma fórmula que Indicadores (horas de ausencia / (normales + ausencia)),
// agrupada por puesto actual de cada persona. Un puesto sin historial usa
// el promedio general.
export function ausentismoPorPuesto(filasMensual, empleados) {
  const puestoPorClave = new Map(empleados.map((e) => [clavePersona(e.empresa, e.legajo), e.desc_puesto]))
  const acc = new Map()
  let totAus = 0
  let totNorm = 0

  filasMensual.forEach((f) => {
    const puesto = puestoPorClave.get(clavePersona(f.empresa, f.legajo))
    if (!puesto) return
    const aus = Number(f.hs_ausencias || 0)
    const norm = Number(f.hs_normales || 0)
    totAus += aus
    totNorm += norm
    const a = acc.get(puesto) || { aus: 0, norm: 0 }
    a.aus += aus
    a.norm += norm
    acc.set(puesto, a)
  })

  const global = totAus + totNorm > 0 ? totAus / (totAus + totNorm) : 0
  const porPuesto = new Map()
  acc.forEach((a, puesto) => porPuesto.set(puesto, a.aus + a.norm > 0 ? a.aus / (a.aus + a.norm) : global))
  return { porPuesto, global }
}
