// Reglas para clasificar a cada persona según cómo vino a sus últimas
// citaciones. Valores de negocio PROVISORIOS — por CLAUDE.md (sección 8)
// tienen que terminar en una tabla de configuración `produccion_*`; viven
// acá, todos juntos, hasta que se apruebe crear esa tabla.
export const REGLAS_ASISTENCIA = {
  // Cuántas de sus últimas citaciones se miran por persona. Son las últimas
  // veces que ESA persona fue citada (no los últimos N sábados del
  // calendario): si se la dejó de citar por faltar, al volver a citarla
  // sigue arrastrando ese historial.
  ultimasCitaciones: 3,
  // A partir de cuántas faltas (dentro de esas últimas citaciones) es crítico.
  faltasCritico: 2,
  // A partir de cuántas faltas es regular (si no llegó a crítico).
  faltasRegular: 1,
}

// Solo estas situaciones cuentan: "Convocado" = todavía no se marcó la
// asistencia, "No convocado" = se lo sacó del operativo (no es una falta).
export const SITUACION_PRESENTE = 'Presente'
export const SITUACION_AUSENTE = 'Ausente'

export const ESTADOS_ASISTENCIA = {
  critico: { label: 'Crítico', orden: 0 },
  regular: { label: 'Regular', orden: 1 },
  ok: { label: 'Sin problemas', orden: 2 },
  sin_historial: { label: 'Sin historial', orden: 3 },
}
