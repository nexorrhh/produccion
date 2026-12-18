import { useState } from 'react'
import { cimometV2 } from '../../app/cimometV2Client'
import { SUBMODULOS } from './submodulos/registro'
import { useIndicadores } from './datos/useIndicadores'
import { Loader } from '../../app/components/Loader'
import './auditoria.css'
import './auditoriaIndicadores.css'

const CLAVE_TAB = 'auditoria.submodulo'

function tabInicial() {
  try {
    const t = localStorage.getItem(CLAVE_TAB)
    if (SUBMODULOS.some((s) => s.key === t)) return t
  } catch {
    // sin storage: se arranca en el primero
  }
  return SUBMODULOS[0].key
}

// Auditoría — SOLO LECTURA sobre cimomet-v2, Legajos (Tango) y el tablero
// comercial: ninguna función de este módulo escribe en esas bases.
// Contenedor de submódulos (ver submodulos/registro.js).
export function AuditoriaPage() {
  const [tab, setTab] = useState(tabInicial)
  const sub = SUBMODULOS.find((s) => s.key === tab) || SUBMODULOS[0]

  const irA = (key) => {
    setTab(key)
    try {
      localStorage.setItem(CLAVE_TAB, key)
    } catch {
      // nada
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (!cimometV2) {
    return (
      <div className="wrap aud-vista">
        <div className="aud-vacio">
          Falta configurar la conexión a cimomet-v2 (VITE_CIMOMETV2_SUPABASE_URL /
          VITE_CIMOMETV2_SUPABASE_ANON_KEY) — sin eso este módulo no tiene de dónde leer.
        </div>
      </div>
    )
  }

  return (
    <div className="wrap aud-vista">
      <div className="aud-header">
        <h1 className="aud-titulo">Auditoría</h1>
        <div className="aud-sub">Solo lectura — {sub.descripcion}.</div>
      </div>

      <nav className="au-tabs" aria-label="Submódulos de Auditoría">
        {SUBMODULOS.map((s) => (
          <button key={s.key} type="button" className={s.key === sub.key ? 'active' : ''} onClick={() => irA(s.key)}>
            {s.label}
          </button>
        ))}
      </nav>

      {sub.usaIndicadores ? <ConIndicadores Componente={sub.componente} irA={irA} /> : <sub.componente />}
    </div>
  )
}

function ConIndicadores({ Componente, irA }) {
  const { ind, cargando, error, recargar } = useIndicadores()
  return (
    <>
      <div className="au-barra-acciones">
        {ind && <span className="au-sub">Datos leídos a las {new Date(ind.cargadoEn).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span>}
        <button type="button" className="btn" onClick={recargar} disabled={cargando}>
          {cargando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      {error && <div className="au-nota au-nota-error">No se pudieron leer los datos: {error}</div>}
      {cargando && !ind ? <Loader texto="Leyendo cimomet-v2, Tango y comercial…" /> : ind && <Componente ind={ind} irA={irA} />}
    </>
  )
}
