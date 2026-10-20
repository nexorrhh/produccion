export function fmtHs(v) {
  return Math.round(Number(v) || 0).toLocaleString('es-AR') + ' h'
}

export function fmtPct(v) {
  return Math.round((Number(v) || 0) * 100) + '%'
}

export function fmtSemanas(v) {
  if (!isFinite(v)) return '—'
  return (Math.round(v * 10) / 10).toLocaleString('es-AR') + ' sem'
}
