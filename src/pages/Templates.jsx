import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { CATEGORIAS } from '../lib.js'

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_]/g, '')

export default function Templates({ ctx }) {
  const [list, setList] = useState([])
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', language: 'es', category: 'utility', area_id: '', variables: '', body_preview: '' })

  async function load() {
    const { data, error } = await supabase.from('templates').select('*').order('name')
    if (error) setError(error.message)
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault(); setError('')
    const variables = form.variables.split(',').map(slug).filter(Boolean)
    const { error } = await supabase.from('templates').insert({
      name: form.name.trim(), language: form.language.trim(), category: form.category,
      area_id: form.area_id || null, variables, body_preview: form.body_preview || null,
    })
    if (error) return setError(error.message)
    setForm({ ...form, name: '', variables: '', body_preview: '' }); load()
  }
  async function toggle(t) {
    const { error } = await supabase.from('templates').update({ active: !t.active }).eq('id', t.id)
    if (error) setError(error.message); else load()
  }

  return (
    <>
      <h2>Plantillas</h2>
      <p className="muted">Solo se pueden enviar plantillas <b>aprobadas por Meta</b>. Acá se registra cuáles hay disponibles y a qué área pertenecen; el nombre debe ser idéntico al de Meta.</p>
      {error && <div className="msg err">{error}</div>}
      <div className="card scroll">
        <table>
          <thead><tr><th>Nombre en Meta</th><th>Idioma</th><th>Categoría</th><th>Área</th><th>Variables</th><th>Vista previa</th><th /></tr></thead>
          <tbody>{list.map((t) => (
            <tr key={t.id}><td>{t.name}</td><td>{t.language}</td><td>{CATEGORIAS[t.category]}</td>
              <td>{ctx.areas.find((a) => a.id === t.area_id)?.nombre || 'General'}</td>
              <td>{t.variables.length ? t.variables.join(', ') : '—'}</td><td>{t.body_preview || '—'}</td>
              <td>{ctx.isAdmin ? <button className="ghost small" onClick={() => toggle(t)}>{t.active ? 'Desactivar' : 'Activar'}</button> : (t.active ? '' : 'Inactiva')}</td></tr>
          ))}</tbody>
        </table>
      </div>

      {ctx.isAdmin && (
        <form className="card" onSubmit={add}>
          <h3>Registrar plantilla aprobada</h3>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div><label>Nombre en Meta</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><label>Idioma</label><input value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} style={{ width: 90 }} required /></div>
            <div><label>Categoría</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['marketing', 'utility', 'authentication'].map((k) => <option key={k} value={k}>{CATEGORIAS[k]}</option>)}</select></div>
            <div><label>Área</label><select value={form.area_id} onChange={(e) => setForm({ ...form, area_id: e.target.value })}>
              <option value="">General (todas)</option>{ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
          </div>
          <label>Variables en orden ({'{{1}}, {{2}}…'}), separadas por coma. Usá nombres simples: nombre, monto, fecha</label>
          <input value={form.variables} onChange={(e) => setForm({ ...form, variables: e.target.value })} placeholder="nombre, monto, fecha" />
          <label>Texto de referencia (opcional)</label>
          <textarea rows={2} value={form.body_preview} onChange={(e) => setForm({ ...form, body_preview: e.target.value })} />
          <p><button>Registrar</button></p>
        </form>
      )}
    </>
  )
}
