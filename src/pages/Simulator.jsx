import { useMemo, useState } from 'react'
import { CATEGORIAS, fmtInt, fmtUsd } from '../lib.js'
import { currentRates, simulate } from '../simulate.js'

const FREE_SERVICE = 1000
let seq = 1
const newLine = (o = {}) => ({ id: seq++, area: 'comercial', country: 'PY', category: 'marketing', qty: 500, ...o })

/** Calculadora: cantidad de mensajes × tarifa del tipo de envío. Lee las tarifas vigentes de rate_card. */
export default function Simulator({ rates, areas }) {
  const [lines, setLines] = useState(() => [newLine({ area: 'cobranzas', category: 'utility', qty: 1800 }), newLine()])
  const [delivery, setDelivery] = useState(100)
  const [fx, setFx] = useState(7500)
  const [free, setFree] = useState(true)

  const table = useMemo(() => currentRates(rates), [rates])
  const countries = useMemo(() => [...new Set(rates.map((r) => r.country))].sort(), [rates])
  const res = useMemo(() => simulate(lines, table, delivery, free ? FREE_SERVICE : 0), [lines, table, delivery, free])
  const nombre = (id) => areas.find((a) => a.id === id)?.nombre || id

  const patch = (id, p) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)))
  const add = (o) => setLines((ls) => [...ls, newLine({ country: countries[0] || 'PY', ...o })])
  const del = (id) => setLines((ls) => ls.filter((l) => l.id !== id))

  const split = (map, label) => {
    const entries = Object.entries(map).filter(([, v]) => v > 0)
    if (!entries.length) return <p className="muted">Sin costo para mostrar.</p>
    return entries.map(([k, v]) => (
      <div key={k} style={{ marginBottom: 8 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><span>{label(k)}</span><b>{fmtUsd(v)}</b></div>
        <div className="bar"><i style={{ width: (res.total > 0 ? (v / res.total) * 100 : 0) + '%' }} /></div>
      </div>
    ))
  }

  return (
    <div className="card">
      <h3>Simulador de costos</h3>
      <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
        Cantidad de mensajes × tarifa del tipo de envío, con las tarifas vigentes de la tabla de abajo. Sirve para presupuestar una campaña antes de enviarla.
      </p>

      {lines.map((l, i) => {
        const r = res.lines[i]
        return (
          <div className="row" key={l.id} style={{ alignItems: 'flex-end', marginBottom: 10 }}>
            <div><label>Centro de costos</label>
              <select value={l.area} onChange={(e) => patch(l.id, { area: e.target.value })}>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select></div>
            <div><label>País</label>
              <select value={l.country} onChange={(e) => patch(l.id, { country: e.target.value })}>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </select></div>
            <div><label>Tipo de envío</label>
              <select value={l.category} onChange={(e) => patch(l.id, { category: e.target.value })}>
                {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></div>
            <div><label>Cantidad</label>
              <input type="number" min="0" step="1" value={l.qty} style={{ width: 110 }}
                onChange={(e) => patch(l.id, { qty: Math.max(0, parseInt(e.target.value, 10) || 0) })} /></div>
            <div className="muted" style={{ minWidth: 130, fontSize: 13 }}>
              {r.noRate ? <span style={{ color: 'var(--err)' }}>Sin tarifa cargada</span> : <>{fmtUsd(r.rate)} por mensaje<br /><b style={{ color: 'var(--ink)' }}>{fmtUsd(r.cost)}</b></>}
            </div>
            <button className="ghost small" onClick={() => del(l.id)} aria-label="Quitar línea">Quitar</button>
          </div>
        )
      })}

      <div className="row" style={{ marginBottom: 6 }}>
        <button className="small" onClick={() => add({})}>Agregar línea</button>
        <button className="ghost small" onClick={() => add({ area: 'cobranzas', category: 'utility', qty: 1800 })}>Cobranza 1.800</button>
        <button className="ghost small" onClick={() => add({ area: 'comercial', category: 'marketing', qty: 500 })}>Difusión 500</button>
      </div>

      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div><label>Tasa de entrega estimada (%)</label>
          <input type="number" min="0" max="100" value={delivery} style={{ width: 120 }} onChange={(e) => setDelivery(e.target.value)} /></div>
        <div><label>Tipo de cambio (Gs. por USD)</label>
          <input type="number" min="0" step="10" value={fx} style={{ width: 140 }} onChange={(e) => setFx(Number(e.target.value) || 0)} /></div>
        <label className="check" style={{ margin: '0 0 8px' }}>
          <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />
          Descontar {fmtInt(FREE_SERVICE)} mensajes de servicio gratis por mes
        </label>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Meta cobra por mensaje entregado, no por enviado. El tipo de cambio es de referencia: ajustalo al del día. No se modelan los descuentos por volumen de utilidad.
      </p>
      {res.missing && <div className="msg err">Hay líneas con un país o tipo sin tarifa cargada. Se calculan en cero.</div>}

      <div className="grid" style={{ margin: '12px 0' }}>
        <div className="kpi dark"><span>Costo estimado (USD)</span><b>{fmtUsd(res.total)}</b></div>
        <div className="kpi"><span>Costo estimado (Gs.)</span><b>{fmtInt(Math.round(res.total * fx))}</b></div>
        <div className="kpi"><span>Mensajes entregados</span><b>{fmtInt(Math.round(res.delivered))}</b></div>
        <div className="kpi"><span>Costo promedio por mensaje</span><b style={{ fontSize: 20 }}>{fmtUsd(res.delivered > 0 ? res.total / res.delivered : 0)}</b></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div><h3>Por centro de costos</h3>{split(res.byArea, nombre)}</div>
        <div><h3>Por tipo de envío</h3>{split(res.byCategory, (k) => CATEGORIAS[k] || k)}</div>
      </div>
    </div>
  )
}
