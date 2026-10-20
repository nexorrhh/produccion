const OPCIONES = [
  { key: '', label: 'Todos' },
  { key: 'quincenal', label: 'Quincenales' },
  { key: 'mensual', label: 'Mensuales' },
]

export function FiltroTipo({ valor, onCambiar }) {
  return (
    <div className="pf-pills">
      {OPCIONES.map((o) => (
        <button key={o.key} className={valor === o.key ? 'active' : ''} onClick={() => onCambiar(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
