const nf = (dec) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: dec, minimumFractionDigits: dec })

export function fmtNum(n, dec = 0) {
  if (n == null || Number.isNaN(n) || !Number.isFinite(n)) return '—'
  return nf(dec).format(n)
}

// Cantidad en la medida de la OT: kg -> toneladas, u -> unidades.
export function fmtCant(n, medida = 'kg') {
  if (n == null || Number.isNaN(n)) return '—'
  if (medida === 'u') return fmtNum(n, 0) + ' u.'
  return fmtNum(n / 1000, n >= 100000 ? 0 : 1) + ' t'
}

export function fmtPct(fraccion, dec = 0, { signo = false } = {}) {
  if (fraccion == null || Number.isNaN(fraccion) || !Number.isFinite(fraccion)) return '—'
  const txt = fmtNum(fraccion * 100, dec) + '%'
  return signo && fraccion > 0 ? '+' + txt : txt
}

export function fmtFecha(iso) {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export function fmtDinero(n, moneda) {
  if (n == null) return '—'
  return (moneda === 'USD' ? 'US$ ' : '$ ') + fmtNum(n, 0)
}
