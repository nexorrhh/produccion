import { PROCESOS_FABRICACION, cargadoEnVentana } from './avanceOts'
import { UMBRALES } from './umbrales'
import { fmtCant, fmtFecha, fmtNum, fmtPct } from './formato'

// Una página para el Directorio: los titulares de cada submódulo + una lista
// de alertas en lenguaje llano, ordenadas por gravedad. No calcula nada
// nuevo: solo resume lo que ya calcularon los otros indicadores.

const GRAVEDAD = { critico: 0, alerta: 1, neutro: 2, bien: 3 }

export function armarResumenDirectorio({ prod, medicion, entregas, cuellos, horas, rendimiento, confiabilidad, operativos, dependencia, cartera, calidad }) {
  const cargado = cargadoEnVentana(prod, medicion, UMBRALES.diasRitmo)
  const producido = { armado: 0, soldadura: 0 }
  for (const [otId, v] of cargado) {
    if (medicion.get(otId)?.medida !== 'kg') continue
    PROCESOS_FABRICACION.forEach((p) => (producido[p] += v[p]))
  }

  const enRiesgo = entregas.filter((e) => e.estado.clave === 'critico' || e.estado.clave === 'alerta')
  const desvios = []
  horas.forEach((h) =>
    h.filas.forEach((f) => {
      if (f.estado === 'critico' || f.estado === 'alerta') desvios.push({ ot: h.ot, ...f })
    })
  )
  const ultimoOp = operativos.find((o) => !o.sinOtCargada) || operativos[0] || null
  const cd = calidad.porProceso.find((p) => p.codigo === 'cd')
  const ap = calidad.porProceso.find((p) => p.codigo === 'ap')
  const maxMeses = Math.max(...cartera.filas.map((f) => f.mesesCartera || 0))

  const kpis = [
    {
      clave: 'produccion',
      titulo: `Producido últimas ${UMBRALES.diasRitmo / 7} semanas`,
      valor: fmtCant(producido.soldadura),
      detalle: `soldado · ${fmtCant(producido.armado)} armado`,
      estado: 'neutro',
      destino: 'entregas',
    },
    {
      clave: 'entregas',
      titulo: 'OT en riesgo de entrega',
      valor: `${enRiesgo.length} de ${entregas.length}`,
      detalle: enRiesgo.map((e) => e.ot.etiqueta).join(' · ') || 'Ninguna',
      estado: enRiesgo.some((e) => e.estado.clave === 'critico') ? 'critico' : enRiesgo.length ? 'alerta' : 'bien',
      destino: 'entregas',
    },
    {
      clave: 'horas',
      titulo: 'Horas por tonelada (real vs cotizado)',
      valor: `${fmtNum(rendimiento.soldadura?.hsPorTonelada)} / ${fmtNum(rendimiento.soldadura?.hsPorToneladaCot)}`,
      detalle: `soldadura · armado ${fmtNum(rendimiento.armado?.hsPorTonelada)} / ${fmtNum(rendimiento.armado?.hsPorToneladaCot)}`,
      estado:
        rendimiento.soldadura?.hsPorTonelada > (rendimiento.soldadura?.hsPorToneladaCot || Infinity) * (1 + UMBRALES.desvioHorasCritico)
          ? 'critico'
          : 'bien',
      destino: 'horas',
    },
    {
      clave: 'cuello',
      titulo: 'Cuello de botella',
      valor: cuellos.principal ? `Esperando ${cuellos.principal.hacia.label}` : 'Sin cuello claro',
      detalle: cuellos.principal ? `${fmtCant(cuellos.principal.kg)} detenidas` : '',
      estado: cuellos.principal ? 'alerta' : 'bien',
      destino: 'entregas',
    },
    {
      clave: 'operativo',
      titulo: 'Último operativo',
      valor: ultimoOp ? fmtFecha(ultimoOp.fecha) : '—',
      detalle: ultimoOp
        ? `${fmtNum(ultimoOp.hsTotal)} hs · ${fmtCant(ultimoOp.excesoKg.armado + ultimoOp.excesoKg.soldadura)} por encima del ritmo normal`
        : '',
      estado: 'neutro',
      destino: 'operativos',
    },
    {
      clave: 'calidad',
      titulo: `Rechazo en Calidad (${UMBRALES.diasCalidadReciente} días)`,
      valor: `${fmtPct(cd?.reciente.tasa, 1)} CD · ${fmtPct(ap?.reciente.tasa, 1)} AP`,
      detalle: `${fmtCant(calidad.retrabajo.kg)} retrabajadas · ${calidad.retrabajo.rechazosAbiertos} rechazos sin resolver`,
      estado: [cd?.reciente.estado, ap?.reciente.estado].includes('critico')
        ? 'critico'
        : [cd?.reciente.estado, ap?.reciente.estado].includes('alerta')
          ? 'alerta'
          : 'bien',
      destino: 'calidad',
    },
    {
      clave: 'cartera',
      titulo: 'Trabajo en cartera',
      valor: `${fmtNum(maxMeses, 1)} meses`,
      detalle: `con la dotación actual · capacidad ≈ ${fmtNum(
        cartera.filas.find((f) => f.proceso === 'soldadura')?.capacidadTMes
      )} t/mes de soldadura`,
      estado: maxMeses < 1 ? 'alerta' : 'bien',
      destino: 'personal',
    },
    {
      clave: 'confiabilidad',
      titulo: 'Confiabilidad de los datos',
      valor: confiabilidad.general == null ? '—' : `${fmtNum(confiabilidad.general)}/100`,
      detalle: 'cuánto creerle a estos números',
      estado: confiabilidad.estado,
      destino: 'confiabilidad',
    },
  ]

  // Alertas en lenguaje llano
  const alertas = []
  entregas.forEach((e) => {
    if (e.estado.clave === 'critico' || e.estado.clave === 'alerta') {
      alertas.push({
        estado: e.estado.clave,
        texto: `${e.ot.etiqueta}${e.ot.cliente ? ' (' + e.ot.cliente + ')' : ''}: ${e.estado.texto.toLowerCase()}${
          e.fechaEstimada ? `; al ritmo actual termina fabricación el ${fmtFecha(e.fechaEstimada)}` : ''
        }.`,
        destino: 'entregas',
      })
    }
  })
  desvios
    .filter((d) => d.estado === 'critico')
    .forEach((d) =>
      alertas.push({
        estado: 'critico',
        texto: `${d.ot.etiqueta}: en ${d.proceso} se consumió ${fmtPct(d.consumido)} de las horas cotizadas con ${fmtPct(
          d.avance
        )} de avance${d.proyeccionFinal && d.cot ? ` — proyecta terminar con ${fmtPct(d.proyeccionFinal / d.cot - 1, 0, { signo: true })} de horas` : ''}.`,
        destino: 'horas',
      })
    )
  entregas
    .filter((e) => e.avanceDudoso)
    .forEach((e) =>
      alertas.push({
        estado: 'alerta',
        texto: `${e.ot.etiqueta}: Calidad inspeccionó más de lo que figura fabricado — el avance de producción no se está cargando, no se puede pronosticar ni controlar horas.`,
        destino: 'confiabilidad',
      })
    )
  if (cuellos.principal) {
    alertas.push({
      estado: 'alerta',
      texto: `Hay ${fmtCant(cuellos.principal.kg)} con ${cuellos.principal.desde.label.toLowerCase()} hecho esperando ${cuellos.principal.hacia.label}.`,
      destino: 'entregas',
    })
  }
  Object.entries(dependencia).forEach(([p, d]) => {
    if (d.estado === 'critico' && d.top)
      alertas.push({
        estado: 'alerta',
        texto: `${d.top.personal?.nombre || 'Una persona'} explica el ${fmtPct(d.top.share)} de la ${p} asignada: si falta, el proceso se resiente.`,
        destino: 'personal',
      })
  })
  confiabilidad.indicadores
    .filter((i) => i.estado === 'critico' && i.clave !== 'coherencia')
    .forEach((i) => alertas.push({ estado: 'alerta', texto: `Datos: ${i.titulo.toLowerCase()} — ${i.valor}.`, destino: 'confiabilidad' }))

  alertas.sort((a, b) => GRAVEDAD[a.estado] - GRAVEDAD[b.estado])
  return { kpis, alertas, producido }
}
