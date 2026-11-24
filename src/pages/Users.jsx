import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { fmtDate, functionError } from '../lib.js'

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
export function genPassword(n = 14) {
  const a = new Uint32Array(n)
  crypto.getRandomValues(a)
  return Array.from(a, (x) => CHARS[x % CHARS.length]).join('')
}

async function call(body) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body })
  if (error) throw new Error(await functionError(error))
  return data
}

const EMPTY = { email: '', nombre: '', role: 'area', area_id: '', password: '' }

export default function Users({ ctx, myId }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [form, setForm] = useState({ ...EMPTY, password: genPassword() })
  const [created, setCreated] = useState(null) // credenciales recién creadas (se muestran una sola vez)
  const [editing, setEditing] = useState(null)
  const [resetFor, setResetFor] = useState(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    try { setUsers((await call({ action: 'list' })).users) } catch (e) { setError(e.message) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const areaName = (id) => ctx.areas.find((a) => a.id === id)?.nombre || '—'

  async function run(body, msg) {
    setError(''); setOk(''); setBusy(true)
    try { await call(body); if (msg) setOk(msg); await load(); return true } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }

  async function create(e) {
    e.preventDefault()
    const good = await run({ action: 'create', ...form })
    if (good) {
      setCreated({ email: form.email, password: form.password })
      setForm({ ...EMPTY, password: genPassword() })
    }
  }

  async function saveEdit(e) {
    e.preventDefault()
    if (await run({ action: 'update', user_id: editing.id, nombre: editing.nombre, role: editing.role, area_id: editing.area_id }, 'Cambios guardados.')) setEditing(null)
  }

  async function savePass(e) {
    e.preventDefault()
    if (await run({ action: 'reset_password', user_id: resetFor.id, password: resetFor.password }, null)) {
      setCreated({ email: resetFor.email, password: resetFor.password, reset: true }); setResetFor(null)
    }
  }

  const remove = (u) => confirm(`¿Eliminar definitivamente a ${u.email}? Esta acción no se puede deshacer. Si solo querés que no entre más, usá "Desactivar".`) && run({ action: 'delete', user_id: u.id }, 'Usuario eliminado.')

  return (
    <>
      <h2>Usuarios</h2>
      {error && <div className="msg err">{error}</div>}
      {ok && <div className="msg ok">{ok}</div>}
      {created && (
        <div className="msg info">
          <b>{created.reset ? 'Nueva contraseña de' : 'Usuario creado:'} {created.email}</b><br />
          Contraseña: <code style={{ fontSize: 16 }}>{created.password}</code>{' '}
          <button className="ghost small" onClick={() => navigator.clipboard.writeText(created.password)}>Copiar</button><br />
          <span className="muted">Se muestra una sola vez: entregásela por un canal seguro y pedile que la cambie desde “Mi cuenta”.</span>{' '}
          <button className="link" onClick={() => setCreated(null)}>Cerrar</button>
        </div>
      )}

      <form className="card" onSubmit={create}>
        <h3>Crear usuario</h3>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px' }}><label>Correo</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div style={{ flex: '1 1 180px' }}><label>Nombre</label><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required /></div>
          <div><label>Rol</label><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="area">Usuario de un área</option><option value="admin">Administrador</option></select></div>
          {form.role === 'area' && <div><label>Área</label><select value={form.area_id} onChange={(e) => setForm({ ...form, area_id: e.target.value })} required>
            <option value="">Elegir…</option>{ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>}
        </div>
        <label>Contraseña inicial (mínimo 10 caracteres)</label>
        <div className="row">
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={10} required style={{ maxWidth: 300 }} />
          <button type="button" className="ghost small" onClick={() => setForm({ ...form, password: genPassword() })}>Generar otra</button>
        </div>
        <p><button disabled={busy}>{busy ? 'Creando…' : 'Crear usuario'}</button></p>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>Los administradores ven todas las áreas y gestionan usuarios, plantillas y tarifas. Los usuarios de un área solo ven y envían lo de su área.</p>
      </form>

      <div className="card scroll">
        <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Usuarios ({users.length})</h3><button className="ghost small" onClick={load}>Actualizar</button></div>
        {loading ? <p className="muted">Cargando…</p> : (
          <table>
            <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Área</th><th>Estado</th><th>Último ingreso</th><th /></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}>
                <td>{u.nombre || '—'}{u.id === myId && <span className="muted"> (vos)</span>}</td><td>{u.email}</td>
                <td>{u.role === 'admin' ? 'Administrador' : u.role === 'area' ? 'Área' : <span className="chip queued">Sin perfil</span>}</td>
                <td>{u.role === 'admin' ? 'Todas' : areaName(u.area_id)}</td>
                <td><span className={'chip ' + (u.disabled ? 'failed' : 'read')}>{u.disabled ? 'Desactivado' : 'Activo'}</span></td>
                <td>{fmtDate(u.last_sign_in_at)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="ghost small" onClick={() => setEditing({ ...u, role: u.role || 'area', area_id: u.area_id || '' })}>Editar</button>{' '}
                  <button className="ghost small" onClick={() => setResetFor({ id: u.id, email: u.email, password: genPassword() })}>Contraseña</button>{' '}
                  {u.id !== myId && <>
                    <button className="ghost small" disabled={busy} onClick={() => run({ action: 'update', user_id: u.id, disabled: !u.disabled }, u.disabled ? 'Usuario activado.' : 'Usuario desactivado.')}>{u.disabled ? 'Activar' : 'Desactivar'}</button>{' '}
                    <button className="ghost small" disabled={busy} onClick={() => remove(u)}>Eliminar</button>
                  </>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      {editing && (
        <form className="card" onSubmit={saveEdit}>
          <h3>Editar {editing.email}</h3>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div><label>Nombre</label><input value={editing.nombre || ''} onChange={(e) => setEditing({ ...editing, nombre: e.target.value })} /></div>
            <div><label>Rol</label><select value={editing.role} disabled={editing.id === myId} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
              <option value="area">Usuario de un área</option><option value="admin">Administrador</option></select></div>
            {editing.role === 'area' && <div><label>Área</label><select value={editing.area_id} onChange={(e) => setEditing({ ...editing, area_id: e.target.value })} required>
              <option value="">Elegir…</option>{ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>}
          </div>
          <p className="row"><button disabled={busy}>Guardar</button><button type="button" className="ghost" onClick={() => setEditing(null)}>Cancelar</button></p>
        </form>
      )}

      {resetFor && (
        <form className="card" onSubmit={savePass}>
          <h3>Nueva contraseña para {resetFor.email}</h3>
          <div className="row">
            <input value={resetFor.password} onChange={(e) => setResetFor({ ...resetFor, password: e.target.value })} minLength={10} required style={{ maxWidth: 300 }} />
            <button type="button" className="ghost small" onClick={() => setResetFor({ ...resetFor, password: genPassword() })}>Generar otra</button>
          </div>
          <p className="row"><button disabled={busy}>Cambiar contraseña</button><button type="button" className="ghost" onClick={() => setResetFor(null)}>Cancelar</button></p>
        </form>
      )}
    </>
  )
}
