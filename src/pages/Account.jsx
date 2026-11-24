import { useState } from 'react'
import { supabase } from '../supabase.js'

export default function Account({ session, ctx }) {
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const areaName = ctx.areas.find((a) => a.id === ctx.areaId)?.nombre

  async function save(e) {
    e.preventDefault(); setMsg(null)
    if (pass.length < 10) return setMsg({ type: 'err', text: 'La contraseña debe tener al menos 10 caracteres.' })
    if (pass !== pass2) return setMsg({ type: 'err', text: 'Las contraseñas no coinciden.' })
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pass })
    setBusy(false)
    if (error) return setMsg({ type: 'err', text: error.message })
    setPass(''); setPass2(''); setMsg({ type: 'ok', text: 'Contraseña actualizada.' })
  }

  return (
    <>
      <h2>Mi cuenta</h2>
      <div className="card">
        <p style={{ margin: 0 }}><b>{ctx.profile?.nombre || '—'}</b><br />
          <span className="muted">{session.user.email} · {ctx.isAdmin ? 'Administrador' : areaName || 'Sin área'}</span></p>
      </div>
      <form className="card" onSubmit={save} style={{ maxWidth: 420 }}>
        <h3>Cambiar contraseña</h3>
        <label>Nueva contraseña (mínimo 10 caracteres)</label>
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" required />
        <label>Repetila</label>
        <input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" required />
        {msg && <div className={'msg ' + msg.type}>{msg.text}</div>}
        <p><button disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button></p>
      </form>
    </>
  )
}
