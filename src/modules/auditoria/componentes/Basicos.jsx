import { ESTADOS } from '../indicadores/umbrales'

// Piezas visuales compartidas por los submódulos de Auditoría.
// Regla: el estado nunca va solo en color — siempre ícono + texto.

export function EstadoChip({ estado = 'neutro', texto }) {
  const e = ESTADOS[estado] || ESTADOS.neutro
  return (
    <span className={'au-estado au-estado-' + estado}>
      <span aria-hidden="true">{e.icono}</span> {texto || e.texto}
    </span>
  )
}

export function Kpi({ titulo, valor, detalle, estado, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} className={'au-kpi' + (onClick ? ' clickable' : '')} onClick={onClick}>
      <div className="au-kpi-titulo">{titulo}</div>
      <div className="au-kpi-valor">{valor}</div>
      {detalle && <div className="au-kpi-detalle">{detalle}</div>}
      {estado && estado !== 'neutro' && (
        <div className="au-kpi-estado">
          <EstadoChip estado={estado} />
        </div>
      )}
    </Tag>
  )
}

// Barra de progreso de una sola serie. `marca` (0-1) dibuja una línea de
// referencia (ej. % de horas consumidas sobre el % de avance).
export function Barra({ valor, marca, titulo }) {
  const v = Math.max(0, Math.min(1, valor || 0))
  const m = marca == null ? null : Math.max(0, Math.min(1, marca))
  return (
    <div className="au-barra" title={titulo} role="img" aria-label={titulo}>
      <div className="au-barra-relleno" style={{ width: v * 100 + '%' }} />
      {m != null && <div className="au-barra-marca" style={{ left: `calc(${m * 100}% - 1px)` }} />}
    </div>
  )
}

export function Seccion({ titulo, descripcion, children, acciones }) {
  return (
    <section className="au-seccion">
      <header className="au-seccion-header">
        <div>
          <h2 className="au-seccion-titulo">{titulo}</h2>
          {descripcion && <p className="au-seccion-desc">{descripcion}</p>}
        </div>
        {acciones}
      </header>
      {children}
    </section>
  )
}

export function Nota({ children, tipo = 'info' }) {
  return <div className={'au-nota au-nota-' + tipo}>{children}</div>
}

export function Vacio({ children }) {
  return <div className="au-vacio">{children}</div>
}

export function TablaWrap({ children }) {
  return (
    <div className="au-tabla-wrap">
      <table className="au-tabla">{children}</table>
    </div>
  )
}
