import { useModulosPermitidos } from '../../app/auth/useModulosPermitidos'
import { Loader } from '../../app/components/Loader'
import { BloqueChequeo } from './components/BloqueChequeo'
import { BloqueOperativos } from './components/BloqueOperativos'
import { BloqueHorasSinOt } from './components/BloqueHorasSinOt'
import './inicio.css'

// Novedades del panel en una sola pantalla. Cada bloque se muestra solo a quien tiene permiso
// para el módulo del que salen esos datos (la "fuente" de cada bloque): así un supervisor ve
// los operativos pero no las horas sin OT. Para sumar un bloque, agregarlo acá.
const BLOQUES = [
  { key: 'chequeo', modulo: 'horas-presentismo', Componente: BloqueChequeo },
  { key: 'operativos', modulo: 'operativos', Componente: BloqueOperativos },
  { key: 'horas-sin-ot', modulo: 'planificacion', Componente: BloqueHorasSinOt },
]

export function InicioPage() {
  const permitidos = useModulosPermitidos()
  if (permitidos === null) return <Loader texto="Cargando…" />
  const visibles = BLOQUES.filter((b) => permitidos.includes(b.modulo))

  return (
    <div className="wrap ini-wrap">
      {visibles.length ? (
        visibles.map(({ key, Componente }) => <Componente key={key} />)
      ) : (
        <p className="ini-gris">Todavía no hay novedades para mostrar con tus permisos.</p>
      )}
    </div>
  )
}
