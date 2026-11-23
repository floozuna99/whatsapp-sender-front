import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { fmtInt } from '../lib.js'

export const sum = (rows, k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0)
export const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + ' %' : '—')

export function Kpis({ rows }) {
  const rec = sum(rows, 'recibidos'), leidos = sum(rows, 'leidos')
  const items = [
    ['Enviados', fmtInt(sum(rows, 'enviados'))],
    ['Con error', fmtInt(sum(rows, 'con_error'))],
    ['Recibidos', fmtInt(rec)],
    ['Leídos', fmtInt(leidos)],
    ['Respondidos', fmtInt(sum(rows, 'respondidos'))],
  ]
  return (
    <div className="grid">
      {items.map(([l, v]) => <div className="kpi" key={l}><span>{l}</span><b>{v}</b></div>)}
      <div className="kpi dark"><span>Tasa de apertura</span><b>{pct(leidos, rec)}</b></div>
    </div>
  )
}

export default function Dashboard({ ctx, onOpenCampaign }) {
  const [rows, setRows] = useState([])
  const [area, setArea] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    let q = supabase.from('campaign_metrics').select('*')
    if (area) q = q.eq('area_id', area)
    const { data, error } = await q
    if (error) setError(error.message)
    setRows(data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [area])

  const nombreArea = (id) => ctx.areas.find((a) => a.id === id)?.nombre || id

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Tablero de métricas</h2>
        <div className="row">
          {ctx.isAdmin && (
            <select value={area} onChange={(e) => setArea(e.target.value)} style={{ width: 200 }}>
              <option value="">Todas las áreas</option>
              {ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          )}
          <button className="ghost small" onClick={load}>Actualizar</button>
        </div>
      </div>
      {error && <div className="msg err">{error}</div>}
      <Kpis rows={rows} />
      <p className="muted" style={{ fontSize: 13 }}>
        La tasa de apertura es leídos ÷ recibidos. Meta solo informa "leído" si la persona tiene activados los acuses de lectura, por eso es una aproximación.
      </p>
      <div className="card scroll">
        <h3>Por campaña</h3>
        {loading ? <p className="muted">Cargando…</p> : rows.length === 0 ? <p className="muted">Todavía no hay campañas.</p> : (
          <table>
            <thead><tr><th>Campaña</th><th>Área</th><th className="n">Enviados</th><th className="n">Error</th><th className="n">Recibidos</th><th className="n">Leídos</th><th className="n">Respondidos</th><th className="n">Apertura</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.campaign_id}>
                  <td><button className="link" onClick={() => onOpenCampaign(r.campaign_id)}>{r.campaign}</button></td>
                  <td>{nombreArea(r.area_id)}</td>
                  <td className="n">{fmtInt(r.enviados)}</td><td className="n">{fmtInt(r.con_error)}</td>
                  <td className="n">{fmtInt(r.recibidos)}</td><td className="n">{fmtInt(r.leidos)}</td>
                  <td className="n">{fmtInt(r.respondidos)}</td>
                  <td className="n">{r.tasa_apertura_pct != null ? r.tasa_apertura_pct + ' %' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
