import { colorAusentismo, fmtPct1, fmtHorasEnteras } from '../lib/calculoIndicadores'

function Kpi({ valor, label, sub, colorVar }) {
  return (
    <div className="hp-kpi" style={{ borderLeftColor: colorVar }}>
      <p className="hp-kpi-label">{label}</p>
      <p className="hp-kpi-valor" style={{ color: colorVar }}>
        {valor}
      </p>
      {sub && <p className="hp-kpi-sub">{sub}</p>}
    </div>
  )
}

// KPIs de presentismo/horas — los usan Indicadores (por sección) y Ficha
// (individual y grupo), mismo cálculo (lib/calculoIndicadores.js). Mismo
// orden que Tablero_RRHH: total, desglose de horas, y después ausentismo
// y puntualidad.
export function KpisBloque({ kpis }) {
  const tieneDesglose50 = kpis.ext50Semana !== undefined
  return (
    <>
      <div className="hp-kpis">
        <Kpi
          valor={fmtHorasEnteras(kpis.hs_totales)}
          label="Horas trabajadas totales"
          sub="Normales + extras 50% + extras 100%"
          colorVar="var(--com)"
        />
        <Kpi valor={fmtHorasEnteras(kpis.hs_esperadas)} label="Horas esperadas" colorVar="var(--text)" />
        <Kpi
          valor={fmtPct1(kpis.pctCumplimiento)}
          label="Cumplimiento de horas normales"
          sub="Horas normales / Horas esperadas"
          colorVar="var(--com)"
        />
      </div>
      <div className="hp-kpis">
        <Kpi valor={fmtHorasEnteras(kpis.hs_normales) + 'h'} label="Horas normales" sub="Jornada ordinaria" colorVar="var(--com)" />
        <Kpi
          valor={fmtHorasEnteras(kpis.hs_extra50) + 'h'}
          label="Horas extras 50%"
          sub={
            tieneDesglose50
              ? `En semana: ${fmtHorasEnteras(kpis.ext50Semana)}h · Sábados: ${fmtHorasEnteras(kpis.ext50Sabado)}h`
              : undefined
          }
          colorVar="#7c3aed"
        />
        <Kpi valor={fmtHorasEnteras(kpis.hs_extra100) + 'h'} label="Horas extras 100%" sub="Liquidadas al 100%" colorVar="#dc2626" />
      </div>
      <div className="hp-kpis">
        <Kpi valor={fmtPct1(kpis.pctAusentismo)} label="Ausentismo" colorVar={colorAusentismo(kpis.pctAusentismo)} />
        <Kpi valor={fmtPct1(kpis.pctPresentismo)} label="Presentismo (días)" colorVar="var(--green)" />
        <Kpi valor={kpis.cantTardanzas} label="Tardanzas" colorVar="var(--amber)" />
        <Kpi valor={fmtPct1(kpis.pctPuntualidad)} label="Puntualidad" colorVar="var(--green)" />
      </div>
    </>
  )
}
