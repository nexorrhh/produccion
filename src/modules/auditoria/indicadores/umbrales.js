// Umbrales de los semáforos de Auditoría, todos en un solo lugar.
// PROVISORIOS: son valores de arranque para ver los tableros. CLAUDE.md pide
// que los valores de negocio vivan en tablas de configuración — cuando el
// gerente los valide, pasan a una tabla produccion_* editable desde
// Configuración y este archivo queda solo como fallback.

export const UMBRALES = {
  // Ventanas de cálculo
  diasRitmo: 28, // ritmo de avance para pronosticar entregas
  diasDependencia: 60, // quién hizo el avance (asignaciones)
  diasCalidadReciente: 90,
  diasHabilesConfiabilidad: 20,

  // Entregas: margen (días) antes de la fecha comprometida para pasar a "ajustada"
  margenEntregaDias: 14,
  // Fracción pendiente por debajo de la cual un proceso se da por terminado
  pendienteTerminado: 0.03,
  // Calidad inspeccionó más de esta fracción por encima del avance cargado
  // -> el avance de la OT no se está cargando
  avanceDudoso: 0.2,

  // Horas: desvío entre % de horas consumidas y % de avance físico
  desvioHorasAlerta: 0.05, // 5 puntos
  desvioHorasCritico: 0.15, // 15 puntos

  // Confiabilidad (puntaje 0-100)
  puntajeBueno: 80,
  puntajeRegular: 50,
  horasDiasOk: 7, // días desde la última importación de horas
  horasDiasRegular: 14,

  // Calidad: tasa de rechazo
  rechazoAlerta: 0.03,
  rechazoCritico: 0.08,

  // Personal: si 1 persona hace más de esta proporción de un proceso
  dependenciaAlerta: 0.3,

  // Cartera comercial: escenario de adjudicación sobre lo cotizado abierto,
  // y tope por cotización por encima del cual el tonelaje se considera mal
  // cargado (hay cotizaciones con kg en el campo "toneladas").
  escenarioAdjudicacion: 0.25,
  toneladasMaxCotizacion: 2000,
}

// Estados de semáforo — siempre se muestran con ícono + texto, nunca solo color.
export const ESTADOS = {
  bien: { icono: '✓', texto: 'Bien' },
  alerta: { icono: '!', texto: 'Atención' },
  critico: { icono: '✕', texto: 'Crítico' },
  neutro: { icono: '–', texto: 'Sin dato' },
}

export function estadoPorPuntaje(p) {
  if (p == null || Number.isNaN(p)) return 'neutro'
  if (p >= UMBRALES.puntajeBueno) return 'bien'
  if (p >= UMBRALES.puntajeRegular) return 'alerta'
  return 'critico'
}
