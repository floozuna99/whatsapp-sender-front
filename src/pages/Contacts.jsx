import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { parseFile, downloadCsvTemplate, fmtDate, fmtInt } from '../lib.js'
import { importContacts } from '../contactsImport.js'

export default function Contacts({ ctx }) {
  const [list, setList] = useState([])
  const [search, setSearch] = useState('')
  const [file, setFile] = useState(null)
  const [consent, setConsent] = useState(false)
  const [source, setSource] = useState('Importación de archivo')
  const [areaId, setAreaId] = useState(ctx.areaId || '')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('contacts').select('*').order('created_at', { ascending: false }).limit(500)
    if (error) setError(error.message)
    setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function doImport(e) {
    e.preventDefault(); setError(''); setResult(null); setBusy(true)
    try {
      if (!areaId) throw new Error('Elegí el área de los contactos.')
      const rows = await parseFile(file)
      const res = await importContacts(rows, { areaId, source })
      setResult(res); setFile(null); e.target.reset(); setConsent(false); load()
    } catch (err) { setError(err.message) }
    setBusy(false)
  }

  const shown = list.filter((c) => !search || c.phone.includes(search) || (c.nombre || '').toLowerCase().includes(search.toLowerCase()))
  const estado = (c) => (c.opted_out_at ? 'Dado de baja' : c.opt_in ? 'Con consentimiento' : 'Sin consentimiento')

  return (
    <>
      <h2>Contactos</h2>
      <div className="card">
        <h3>Importar contactos</h3>
        <p className="muted">Archivo .xlsx o .csv con las columnas <b>telefono</b> y <b>nombre</b>. Los números locales (09xx) se convierten a formato internacional con 595.</p>
        <form onSubmit={doImport}>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            {ctx.isAdmin && <div><label>Área</label><select value={areaId} onChange={(e) => setAreaId(e.target.value)} required style={{ width: 200 }}>
              <option value="">Elegir…</option>{ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>}
            <div style={{ flex: '1 1 220px' }}><label>Archivo</label><input type="file" accept=".xlsx,.csv" onChange={(e) => setFile(e.target.files[0])} required /></div>
            <div style={{ flex: '1 1 220px' }}><label>¿Cómo dieron su consentimiento?</label><input value={source} onChange={(e) => setSource(e.target.value)} required /></div>
          </div>
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>Confirmo que estas personas dieron su consentimiento para recibir mensajes de WhatsApp de Altamira. Los contactos que ya existen no se modifican, y quien se dio de baja no se reactiva.</span></label>
          <div className="row">
            <button disabled={busy || !consent || !file}>{busy ? 'Importando…' : 'Importar'}</button>
            <button type="button" className="ghost" onClick={() => downloadCsvTemplate()}>Descargar modelo</button>
          </div>
        </form>
        {error && <div className="msg err">{error}</div>}
        {result && (
          <div className="msg ok">
            Agregados: {fmtInt(result.added)} · Ya existían: {fmtInt(result.valid.size - result.added - result.failed.filter((f) => f.reason !== 'Número inválido').length)} · Con problemas: {fmtInt(result.failed.length)}
            {result.failed.length > 0 && <ul>{result.failed.slice(0, 10).map((f, i) => <li key={i}>{f.phone}: {f.reason}</li>)}</ul>}
          </div>
        )}
      </div>

      <div className="card scroll">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>Lista ({fmtInt(shown.length)})</h3>
          <input placeholder="Buscar por nombre o número" value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 260 }} />
        </div>
        <table>
          <thead><tr><th>Nombre</th><th>Teléfono</th><th>Área</th><th>Estado</th><th>Origen del consentimiento</th><th>Fecha</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.id}><td>{c.nombre || '—'}</td><td>{c.phone}</td><td>{ctx.areas.find((a) => a.id === c.area_id)?.nombre || '—'}</td>
              <td><span className={'chip ' + (c.opted_out_at ? 'failed' : c.opt_in ? 'read' : 'queued')}>{estado(c)}</span></td>
              <td>{c.opt_in_source || '—'}</td><td>{fmtDate(c.opt_in_at)}</td></tr>
          ))}</tbody>
        </table>
        {list.length === 500 && <p className="muted">Se muestran los últimos 500 contactos.</p>}
      </div>
    </>
  )
}
