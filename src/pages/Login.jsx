import { useState } from 'react'
import { supabase } from '../supabase.js'

export default function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError('Correo o contraseña incorrectos.')
    setBusy(false)
  }

  async function sendReset(e) {
    e.preventDefault()
    setBusy(true); setError(''); setInfo('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
    setBusy(false)
    if (error) return setError('No pudimos enviar el correo. Probá de nuevo en unos minutos.')
    // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
    setInfo('Si el correo está registrado, te llegará un enlace en unos minutos. Revisá también la carpeta de spam.')
  }

  if (mode === 'forgot') {
    return (
      <form className="card login" onSubmit={sendReset}>
        <h2>Recuperar contraseña</h2>
        <p className="muted">Ingresá tu correo y te enviamos un enlace para crear una contraseña nueva.</p>
        <label>Correo</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        {error && <div className="msg err">{error}</div>}
        {info && <div className="msg ok">{info}</div>}
        <p><button disabled={busy} style={{ width: '100%' }}>{busy ? 'Enviando…' : 'Enviar enlace'}</button></p>
        <p style={{ textAlign: 'center' }}>
          <button type="button" className="link" onClick={() => { setMode('login'); setError(''); setInfo('') }}>Volver a ingresar</button>
        </p>
      </form>
    )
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
      <p style={{ textAlign: 'center' }}>
        <button type="button" className="link" onClick={() => { setMode('forgot'); setError('') }}>Olvidé mi contraseña</button>
      </p>
    </form>
  )
}
