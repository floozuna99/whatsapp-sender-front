import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import { chunked, downloadCsvTemplate, fmtDate, fmtInt, functionError, parseFile } from '../lib.js'
import { importContacts } from '../contactsImport.js'
import { Kpis } from './Dashboard.jsx'

const ESTADOS = { queued: 'En cola', sent: 'Enviado', delivered: 'Recibido', read: 'Leído', failed: 'Error' }
const ESTADO_CAMP = { draft: 'Borrador', sending: 'Enviando', done: 'Finalizada', cancelled: 'Cancelada' }

/* ---------- Detalle de una campaña ---------- */
function CampaignDetail({ id, onBack }) {
  const [camp, setCamp] = useState(null)
  const [metrics, setMetrics] = useState([])
  const [msgs, setMsgs] = useState([])
  const [sending, setSending] = useState(false)
  const [info, setInfo] = useState(null)
  const alive = useRef(true)

  async function load() {
    const [c, m, ms] = await Promise.all([
      supabase.from('campaigns').select('*, templates(name, category)').eq('id', id).single(),
      supabase.from('campaign_metrics').select('*').eq('campaign_id', id),
      supabase.from('messages').select('id, to_phone, status, error_message, sent_at, delivered_at, read_at, replied_at, contacts(nombre)')
        .eq('campaign_id', id).order('created_at').limit(1000),
    ])
    if (!alive.current) return
    setCamp(c.data); setMetrics(m.data || []); setMsgs(ms.data || [])
  }
  useEffect(() => {
    alive.current = true; load()
    const t = setInterval(load, 10000)
    return () => { alive.current = false; clearInterval(t) }
  }, [id])

  const pendientes = msgs.filter((m) => m.status === 'queued').length

  async function send() {
    setSending(true); setInfo(null)
    let enviados = 0, errores = 0
    try {
      for (;;) {
        const { data, error } = await supabase.functions.invoke('wa-send', { body: { campaign_id: id } })
        if (error) throw new Error(await functionError(error))
        enviados += data.enviados; errores += data.con_error
        setInfo({ type: 'info', text: `Enviando… ${fmtInt(enviados)} enviados, ${fmtInt(errores)} con error, ${fmtInt(data.pendientes)} pendientes.` })
        await load()
        if (!data.pendientes || !data.procesados) break
      }
      setInfo({ type: 'ok', text: `Listo: ${fmtInt(enviados)} enviados y ${fmtInt(errores)} con error.` })
    } catch (e) {
      setInfo({ type: 'err', text: 'No se pudo enviar: ' + e.message })
    }
    setSending(false); load()
  }

  if (!camp) return <p className="muted">Cargando…</p>
  return (
    <>
      <p><button className="link" onClick={onBack}>← Volver a campañas</button></p>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>{camp.name}</h2>
          <span className="muted">Plantilla {camp.templates?.name} · creada {fmtDate(camp.created_at)} · </span>
          <span className={'chip ' + camp.status}>{ESTADO_CAMP[camp.status]}</span>
        </div>
        <div className="row">
          <button className="ghost" onClick={load}>Actualizar</button>
          <button disabled={sending || !pendientes} onClick={() => confirm(`Se van a enviar ${pendientes} mensajes de WhatsApp. ¿Confirmás?`) && send()}>
            {sending ? 'Enviando…' : `Enviar ${pendientes ? fmtInt(pendientes) + ' pendientes' : ''}`}
          </button>
        </div>
      </div>
      {info && <div className={'msg ' + info.type}>{info.text}</div>}
      <Kpis rows={metrics} />
      <div className="card scroll" style={{ marginTop: 16 }}>
        <h3>Mensajes ({fmtInt(msgs.length)})</h3>
        <table>
          <thead><tr><th>Contacto</th><th>Teléfono</th><th>Estado</th><th>Enviado</th><th>Leído</th><th>Respondió</th><th>Detalle del error</th></tr></thead>
          <tbody>{msgs.map((m) => (
            <tr key={m.id}><td>{m.contacts?.nombre || '—'}</td><td>{m.to_phone}</td><td><span className={'chip ' + m.status}>{ESTADOS[m.status]}</span></td>
              <td>{fmtDate(m.sent_at)}</td><td>{fmtDate(m.read_at)}</td><td>{m.replied_at ? 'Sí' : '—'}</td><td>{m.error_message || ''}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}

/* ---------- Nueva campaña ---------- */
function NewCampaign({ ctx, onCreated, onCancel }) {
  const [templates, setTemplates] = useState([])
  const [f, setF] = useState({ name: '', areaId: ctx.areaId || '', templateId: '', mode: 'file', consent: false, source: 'Importación de archivo' })
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('templates').select('*').eq('active', true).order('name').then(({ data }) => setTemplates(data || []))
  }, [])

  const tplList = templates.filter((t) => !t.area_id || t.area_id === f.areaId)
  const tpl = templates.find((t) => t.id === f.templateId)

  async function create(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      if (!f.areaId) throw new Error('Elegí el área.')
      if (!tpl) throw new Error('Elegí una plantilla.')
      const vars = tpl.variables || []
      let targets = [] // { contact, params }

      if (f.mode === 'file') {
        const rows = await parseFile(file)
        const faltan = vars.filter((v) => v !== 'nombre' && !(v in rows[0]))
        if (faltan.length) throw new Error('Al archivo le faltan estas columnas: ' + faltan.join(', '))
        if (vars.includes('nombre') && !('nombre' in rows[0])) throw new Error('Al archivo le falta la columna "nombre".')
        const res = await importContacts(rows, { areaId: f.areaId, source: f.source })
        for (const [phone, row] of res.valid) {
          const contact = res.byPhone.get(phone)
          if (!contact || !contact.opt_in || contact.opted_out_at) continue
          targets.push({ contact, params: Object.fromEntries(vars.map((v) => [v, row[v] ?? contact.nombre ?? ''])) })
        }
      } else {
        const faltan = vars.filter((v) => v !== 'nombre')
        if (faltan.length) throw new Error('Esta plantilla usa variables (' + faltan.join(', ') + ') que hay que traer de un archivo. Elegí "Subir archivo".')
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from('contacts').select('id, phone, nombre, opt_in, opted_out_at')
            .eq('area_id', f.areaId).eq('opt_in', true).is('opted_out_at', null).order('created_at').range(from, from + 999)
          if (error) throw error
          data.forEach((c) => targets.push({ contact: c, params: { nombre: c.nombre || '' } }))
          if (data.length < 1000) break
        }
      }
      if (!targets.length) throw new Error('No hay destinatarios válidos con consentimiento.')

      const { data: camp, error: ce } = await supabase.from('campaigns')
        .insert({ name: f.name.trim(), area_id: f.areaId, template_id: tpl.id }).select('id').single()
      if (ce) throw ce
      await chunked(targets, 500, async (part) => {
        const { error } = await supabase.from('messages').insert(part.map((t) => ({
          campaign_id: camp.id, contact_id: t.contact.id, to_phone: t.contact.phone, status: 'queued', params: t.params,
        })))
        if (error) throw error
      })
      onCreated(camp.id)
    } catch (err) { setError(err.message || String(err)) }
    setBusy(false)
  }

  return (
    <form className="card" onSubmit={create}>
      <h3>Nueva campaña</h3>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 240px' }}><label>Nombre de la campaña</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required placeholder="Ej: Recordatorio de cuotas - diciembre" /></div>
        {ctx.isAdmin && <div><label>Área</label><select value={f.areaId} onChange={(e) => setF({ ...f, areaId: e.target.value, templateId: '' })} required>
          <option value="">Elegir…</option>{ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>}
        <div><label>Plantilla aprobada</label><select value={f.templateId} onChange={(e) => setF({ ...f, templateId: e.target.value })} required>
          <option value="">Elegir…</option>{tplList.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.language})</option>)}</select></div>
      </div>
      {tpl && <p className="muted" style={{ marginBottom: 0 }}>Variables: {tpl.variables.length ? tpl.variables.join(', ') : 'ninguna'}{tpl.body_preview ? ' · ' + tpl.body_preview : ''}</p>}

      <label>Destinatarios</label>
      <div className="row">
        <label className="check" style={{ margin: 0 }}><input type="radio" checked={f.mode === 'file'} onChange={() => setF({ ...f, mode: 'file' })} /> Subir archivo (.xlsx / .csv)</label>
        <label className="check" style={{ margin: 0 }}><input type="radio" checked={f.mode === 'all'} onChange={() => setF({ ...f, mode: 'all' })} /> Todos los contactos con consentimiento del área</label>
      </div>
      {f.mode === 'file' && (
        <>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 260px' }}><label>Archivo con columna <b>telefono</b>{tpl?.variables.length ? ' y ' + tpl.variables.map((v) => '"' + v + '"').join(', ') : ''}</label>
              <input type="file" accept=".xlsx,.csv" onChange={(e) => setFile(e.target.files[0])} required /></div>
            <button type="button" className="ghost" onClick={() => downloadCsvTemplate(tpl?.variables || [])}>Descargar modelo</button>
          </div>
          <label>¿Cómo dieron su consentimiento? (para los contactos nuevos)</label>
          <input value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} required />
        </>
      )}
      <label className="check"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />
        <span>Confirmo que todas estas personas dieron su consentimiento para recibir mensajes de WhatsApp de Altamira. Quienes se dieron de baja quedan excluidos automáticamente.</span></label>
      {error && <div className="msg err">{error}</div>}
      <div className="row"><button disabled={busy || !f.consent}>{busy ? 'Creando…' : 'Crear campaña'}</button><button type="button" className="ghost" onClick={onCancel}>Cancelar</button></div>
      <p className="muted" style={{ fontSize: 13 }}>Crear la campaña no envía nada: queda en cola y la enviás desde su pantalla, con una confirmación.</p>
    </form>
  )
}

/* ---------- Lista ---------- */
export default function Campaigns({ ctx, openId, setOpenId }) {
  const [list, setList] = useState([])
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('campaigns').select('*, templates(name)').order('created_at', { ascending: false })
    if (error) setError(error.message)
    setList(data || [])
  }
  useEffect(() => { load() }, [openId])

  if (openId) return <CampaignDetail id={openId} onBack={() => setOpenId(null)} />
  if (creating) return <NewCampaign ctx={ctx} onCancel={() => setCreating(false)} onCreated={(id) => { setCreating(false); setOpenId(id) }} />

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Campañas</h2>
        <button onClick={() => setCreating(true)}>+ Nueva campaña</button>
      </div>
      {error && <div className="msg err">{error}</div>}
      <div className="card scroll">
        {list.length === 0 ? <p className="muted">Todavía no hay campañas.</p> : (
          <table>
            <thead><tr><th>Campaña</th><th>Área</th><th>Plantilla</th><th>Estado</th><th>Creada</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}><td><button className="link" onClick={() => setOpenId(c.id)}>{c.name}</button></td>
                <td>{ctx.areas.find((a) => a.id === c.area_id)?.nombre}</td><td>{c.templates?.name}</td>
                <td><span className={'chip ' + c.status}>{ESTADO_CAMP[c.status]}</span></td><td>{fmtDate(c.created_at)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  )
}
