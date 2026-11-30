import { useEffect, useState } from 'react'
import { supabase, configOk } from './supabase.js'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Campaigns from './pages/Campaigns.jsx'
import Contacts from './pages/Contacts.jsx'
import Templates from './pages/Templates.jsx'
import Costs from './pages/Costs.jsx'
import Users from './pages/Users.jsx'
import Account from './pages/Account.jsx'
import ResetPassword from './pages/ResetPassword.jsx'

const TABS = [
  ['dashboard', 'Tablero'],
  ['campaigns', 'Campañas'],
  ['contacts', 'Contactos'],
  ['templates', 'Plantillas'],
  ['costs', 'Centro de costos'],
]
const ADMIN_TABS = [['users', 'Usuarios']]
const LAST_TABS = [['account', 'Mi cuenta']]

export default function App() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [areas, setAreas] = useState([])
  const [tab, setTab] = useState('dashboard')
  const [openCampaign, setOpenCampaign] = useState(null)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    if (!configOk) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    supabase.from('profiles').select('nombre, role, area_id').eq('user_id', session.user.id).maybeSingle()
      .then(({ data }) => setProfile(data || { none: true }))
    supabase.from('areas').select('id, nombre').order('nombre').then(({ data }) => setAreas(data || []))
  }, [session])

  if (!configOk) return <main><div className="msg err">Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (ver README).</div></main>
  if (session === undefined) return <main className="muted">Cargando…</main>
  if (!session) return <Login />
  if (recovery) return <ResetPassword onDone={() => setRecovery(false)} />

  const isAdmin = profile?.role === 'admin'
  const areaName = areas.find((a) => a.id === profile?.area_id)?.nombre
  const ctx = { profile, isAdmin, areas, areaId: profile?.area_id || null }

  const goCampaign = (id) => { setOpenCampaign(id); setTab('campaigns') }

  return (
    <>
      <div className="topbar">
        <b>WhatsApp Sender · Altamira</b>
        <span className="sp" />
        <small>{profile?.nombre || session.user.email} · {isAdmin ? 'Administrador' : areaName || 'Sin área'}</small>
        <button className="small" onClick={() => supabase.auth.signOut()}>Salir</button>
      </div>
      <nav>
        {[...TABS, ...(isAdmin ? ADMIN_TABS : []), ...LAST_TABS].map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setOpenCampaign(null) }}>{label}</button>
        ))}
      </nav>
      <main>
        {profile === null ? <p className="muted">Cargando…</p> : profile.none ? (
          <div className="msg err">Tu usuario todavía no tiene un área asignada. Pedile a un administrador que te dé acceso.</div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard ctx={ctx} onOpenCampaign={goCampaign} />}
            {tab === 'campaigns' && <Campaigns ctx={ctx} openId={openCampaign} setOpenId={setOpenCampaign} />}
            {tab === 'contacts' && <Contacts ctx={ctx} />}
            {tab === 'templates' && <Templates ctx={ctx} />}
            {tab === 'costs' && <Costs ctx={ctx} />}
            {tab === 'users' && isAdmin && <Users ctx={ctx} myId={session.user.id} />}
            {tab === 'account' && <Account session={session} ctx={ctx} />}
          </>
        )}
      </main>
    </>
  )
}
