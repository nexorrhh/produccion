import { EstadoChip, Kpi, Nota, Seccion, Vacio } from '../../componentes/Basicos'
import { fmtFecha } from '../../indicadores/formato'

// Una página para el Directorio: titulares + alertas en lenguaje llano.
// Cada tarjeta y cada alerta lleva al submódulo con el detalle.
export function ResumenDirectorio({ ind, irA }) {
  const { kpis, alertas } = ind.directorio
  return (
    <>
      <Nota>
        Foto al {fmtFecha(ind.cargadoEn)} armada con lo que hay cargado en cimomet-v2, Tango (RRHH) y el tablero comercial.
        La confiabilidad de los datos es de <b>{ind.confiabilidad.general == null ? '—' : Math.round(ind.confiabilidad.general)}/100</b>:
        mirá esa pestaña antes de tomar una decisión grande con estos números.
      </Nota>

      <div className="au-kpis">
        {kpis.map((k) => (
          <Kpi key={k.clave} {...k} onClick={() => irA(k.destino)} />
        ))}
      </div>

      <Seccion titulo="Para decidir" descripcion="Lo que hoy pide atención, de lo más grave a lo menos grave.">
        {alertas.length === 0 ? (
          <Vacio>No hay alertas.</Vacio>
        ) : (
          <ul className="au-alertas">
            {alertas.map((a, i) => (
              <li key={i}>
                <EstadoChip estado={a.estado} />
                <span className="au-alerta-texto">{a.texto}</span>
                <button type="button" className="au-link" onClick={() => irA(a.destino)}>
                  Ver detalle →
                </button>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </>
  )
}
