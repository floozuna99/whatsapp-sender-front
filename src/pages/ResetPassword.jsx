import { useState } from 'react'
import { supabase } from '../supabase.js'

/** Se muestra cuando la persona llega desde el enlace de recuperación del correo. */
export default function ResetPassword({ onDone }) {
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function save(e) {
    e.preventDefault(); setMsg(null)
    if (pass.length < 10) return setMsg({ type: 'err', text: 'La contraseña debe tener al menos 10 caracteres.' })
    if (pass !== pass2) return setMsg({ type: 'err', text: 'Las contraseñas no coinciden.' })
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pass })
    setBusy(false)
    if (error) return setMsg({ type: 'err', text: 'No se pudo guardar. El enlace puede haber vencido: pedí uno nuevo desde "Olvidé mi contraseña".' })
    setMsg({ type: 'ok', text: 'Contraseña actualizada. Te llevamos al panel…' })
    window.history.replaceState(null, '', window.location.pathname)
    setTimeout(onDone, 1200)
  }

  return (
    <form className="card login" onSubmit={save}>
      <h2>Nueva contraseña</h2>
      <p className="muted">Elegí una contraseña de al menos 10 caracteres.</p>
      <label>Contraseña nueva</label>
      <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" autoFocus required />
      <label>Repetila</label>
      <input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" required />
      {msg && <div className={'msg ' + msg.type}>{msg.text}</div>}
      <p><button disabled={busy} style={{ width: '100%' }}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button></p>
    </form>
  )
}
