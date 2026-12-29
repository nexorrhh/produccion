import { useState } from 'react'
import { usePlanificacionDatos } from './hooks/usePlanificacionDatos'
import { Capacidad } from './components/Capacidad'
import { CargaCapacidad } from './components/CargaCapacidad'
import { Calendario } from './components/Calendario'
import { Equivalencias } from './components/Equivalencias'
import { HorasSinOT } from './components/HorasSinOT'
import { Loader } from '../../app/components/Loader'
import { Toast } from '../../app/components/Toast'
import './planificacion.css'

const TABS = [
  { key: 'carga', label: 'Carga vs capacidad' },
  { key: 'capacidad', label: 'Capacidad' },
  { key: 'calendario', label: 'Calendario' },
  { key: 'equivalencias', label: 'Equivalencias' },
  { key: 'sin-ot', label: 'Horas sin OT' },
]

// Planificación de horas: capacidad proyectada por puesto y mes (jornada
// real de cada persona según Tango, feriados, ausentismo histórico) y
// cruce contra lo pendiente de las OTs vigentes (presupuesto de horas de
// cimomet-v2, solo lectura). Las dos tablas de configuración propias
// (feriados y equivalencias operación→puesto) se editan desde acá.
export function PlanificacionPage() {
  const datos = usePlanificacionDatos()
  const [vista, setVista] = useState('carga')
  const [toast, setToast] = useState(null)

  function mostrarToast(msg, tipo = '') {
    setToast({ msg, tipo })
    setTimeout(() => setToast(null), 3000)
  }

  return (
    <div className="wrap">
      <div className="pf-tabs">
        {TABS.map((t) => (
          <button key={t.key} className={vista === t.key ? 'active' : ''} onClick={() => setVista(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {datos.cargandoInicial ? (
        <Loader texto="Calculando capacidad…" />
      ) : datos.errorBloqueante ? (
        <div className="pf-error">No se pudieron cargar los datos: {datos.errorBloqueante}</div>
      ) : (
        <div key={vista} className="app-fade">
          {datos.errorConfig && (
            <div className="pf-error pf-aviso-config">
              No se pudieron leer los feriados o las equivalencias ({datos.errorConfig}). ¿Ya se corrió la migración
              0018 en Supabase? Mientras tanto se calcula sin feriados y sin equivalencias.
            </div>
          )}
          {vista === 'carga' && (
            <CargaCapacidad
              empleados={datos.empleados}
              resolverJornada={datos.resolverJornada}
              ausentismo={datos.ausentismo}
              feriadosSet={datos.feriadosSet}
              equivalencias={datos.equivalencias}
              cargaOts={datos.cargaOts}
              errorCargaOts={datos.errorCargaOts}
              onIrAEquivalencias={() => setVista('equivalencias')}
            />
          )}
          {vista === 'capacidad' && (
            <Capacidad
              empleados={datos.empleados}
              mapaClasif={datos.mapaClasif}
              resolverJornada={datos.resolverJornada}
              ausentismo={datos.ausentismo}
              real={datos.real}
              ultimaFechaHoras={datos.ultimaFechaHoras}
              feriados={datos.feriados}
              feriadosSet={datos.feriadosSet}
            />
          )}
          {vista === 'calendario' && (
            <Calendario
              feriados={datos.feriados}
              feriadosSet={datos.feriadosSet}
              recargarFeriados={datos.recargarFeriados}
              mostrarToast={mostrarToast}
            />
          )}
          {vista === 'sin-ot' && (
            <HorasSinOT
              empleados={datos.empleados}
              todosEmpleados={datos.todosEmpleados}
              mapaClasif={datos.mapaClasif}
              resolverJornada={datos.resolverJornada}
              ausentismo={datos.ausentismo}
              feriadosSet={datos.feriadosSet}
              mostrarToast={mostrarToast}
            />
          )}
          {vista === 'equivalencias' && (
            <Equivalencias
              equivalencias={datos.equivalencias}
              recargarEquivalencias={datos.recargarEquivalencias}
              cargaOts={datos.cargaOts}
              empleados={datos.empleados}
              mostrarToast={mostrarToast}
            />
          )}
        </div>
      )}

      <Toast toast={toast} />
    </div>
  )
}
