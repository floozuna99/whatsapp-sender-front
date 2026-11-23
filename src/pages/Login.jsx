import { useState } from 'react'
import { supabase } from '../supabase.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError('Correo o contraseña incorrectos.')
    setBusy(false)
  }

  return (
    <form className="card login" onSubmit={submit}>
      <h2>WhatsApp Sender</h2>
      <p className="muted">Altamira Group · ingresá con tu usuario.</p>
      <label>Correo</label>
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      <label>Contraseña</label>
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <div className="msg err">{error}</div>}
      <p><button disabled={busy} style={{ width: '100%' }}>{busy ? 'Ingresando…' : 'Ingresar'}</button></p>
    </form>
  )
}
