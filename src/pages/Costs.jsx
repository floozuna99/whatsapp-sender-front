import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { CATEGORIAS, fmtInt, fmtUsd } from '../lib.js'
import Simulator from './Simulator.jsx'

export default function Costs({ ctx }) {
  const [rows, setRows] = useState([])
  const [rates, setRates] = useState([])
  const [error, setError] = useState('')
  const [form, setForm] = useState({ country: 'PY', category: 'marketing', price_usd: '', valid_from: new Date().toISOString().slice(0, 10) })

  async function load() {
    const [c, r] = await Promise.all([
      supabase.from('cost_center').select('*'),
      supabase.from('rate_card').select('*').order('valid_from', { ascending: false }),
    ])
    if (c.error) setError(c.error.message)
    setRows(c.data || []); setRates(r.data || [])
  }
  useEffect(() => { load() }, [])

  const byArea = {}
  rows.forEach((r) => {
    const a = (byArea[r.area_id] ||= { msgs: 0, usd: 0 })
    a.msgs += Number(r.mensajes_facturables); a.usd += Number(r.costo_usd)
  })
  const total = Object.values(byArea).reduce((a, x) => a + x.usd, 0)
  const nombre = (id) => ctx.areas.find((a) => a.id === id)?.nombre || id

  async function addRate(e) {
    e.preventDefault(); setError('')
    const { error } = await supabase.from('rate_card').insert({ ...form, price_usd: Number(form.price_usd) })
    if (error) return setError(error.message)
    setForm({ ...form, price_usd: '' }); load()
  }
  async function delRate(id) {
    const { error } = await supabase.from('rate_card').delete().eq('id', id)
    if (error) setError(error.message); else load()
  }

  return (
    <>
      <h2>Centro de costos</h2>
      {error && <div className="msg err">{error}</div>}
      {rates.length === 0 && <div className="msg info">Todavía no hay tarifas cargadas, así que el costo figura en $ 0. {ctx.isAdmin ? 'Cargalas abajo con los valores de la lista oficial de precios de Meta.' : 'Pedile a un administrador que cargue las tarifas de Meta.'}</div>}
      <div className="grid">
        <div className="kpi dark"><span>Costo total (USD)</span><b>{fmtUsd(total)}</b></div>
        {Object.entries(byArea).map(([id, a]) => (
          <div className="kpi" key={id}><span>{nombre(id)}</span><b>{fmtUsd(a.usd)}</b><small className="muted">{fmtInt(a.msgs)} mensajes facturables</small></div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>Costo = mensajes facturables (según el aviso de Meta) × tarifa vigente de su categoría y país. Es una estimación; la factura oficial es la de Meta.</p>

      <div className="card scroll">
        <h3>Detalle por campaña</h3>
        {rows.length === 0 ? <p className="muted">Sin datos todavía.</p> : (
          <table>
            <thead><tr><th>Área</th><th>Campaña</th><th>Categoría</th><th className="n">Mensajes facturables</th><th className="n">Costo USD</th></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}><td>{nombre(r.area_id)}</td><td>{r.campaign}</td><td>{CATEGORIAS[r.categoria] || r.categoria || '—'}</td><td className="n">{fmtInt(r.mensajes_facturables)}</td><td className="n">{fmtUsd(r.costo_usd)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <Simulator rates={rates} areas={ctx.areas} />

      <div className="card scroll">
        <h3>Tarifas por mensaje</h3>
        <table>
          <thead><tr><th>País</th><th>Categoría</th><th className="n">USD por mensaje</th><th>Vigente desde</th><th /></tr></thead>
          <tbody>{rates.map((r) => (
            <tr key={r.id}><td>{r.country}</td><td>{CATEGORIAS[r.category]}</td><td className="n">{r.price_usd}</td><td>{r.valid_from}</td>
              <td>{ctx.isAdmin && <button className="ghost small" onClick={() => delRate(r.id)}>Quitar</button>}</td></tr>
          ))}</tbody>
        </table>
        {ctx.isAdmin && (
          <form onSubmit={addRate} className="row" style={{ marginTop: 14, alignItems: 'flex-end' }}>
            <div><label>País</label><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })} style={{ width: 80 }} required /></div>
            <div><label>Categoría</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label>USD por mensaje</label><input type="number" step="0.00001" min="0" value={form.price_usd} onChange={(e) => setForm({ ...form, price_usd: e.target.value })} style={{ width: 130 }} required /></div>
            <div><label>Vigente desde</label><input type="date" value={form.valid_from} onChange={(e) => setForm({ ...form, valid_from: e.target.value })} required /></div>
            <button>Agregar tarifa</button>
          </form>
        )}
        <p className="muted" style={{ fontSize: 13 }}>Los valores salen de la lista oficial de precios de WhatsApp Business Platform de Meta. Verificalos ahí antes de cargarlos: cambian con el tiempo.</p>
      </div>
    </>
  )
}
