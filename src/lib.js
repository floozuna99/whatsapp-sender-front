import readXlsxFile from 'read-excel-file'

const clean = (s) => String(s ?? '').trim()
const key = (s) =>
  clean(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_')

export const CATEGORIAS = { marketing: 'Marketing', utility: 'Utilidad', authentication: 'Autenticación', service: 'Servicio' }

/** Deja solo dígitos y agrega 595 (Paraguay) si el número viene en formato local. */
export function normalizePhone(raw) {
  let d = clean(raw).replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0')) d = '595' + d.slice(1)
  else if (d.length === 9 && d.startsWith('9')) d = '595' + d
  return /^[0-9]{8,15}$/.test(d) ? d : null
}

function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || ''
  const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ','
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows
}

/** Lee un .xlsx o .csv y devuelve filas como objetos con encabezados normalizados (minúsculas, sin tildes). */
export async function parseFile(file) {
  const rows = /\.xlsx$/i.test(file.name) ? await readXlsxFile(file) : parseCsv(await file.text())
  if (rows.length < 2) throw new Error('El archivo no tiene filas de datos.')
  const headers = rows[0].map(key)
  return rows
    .slice(1)
    .filter((r) => r.some((c) => clean(c) !== ''))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, clean(r[i])])))
}

export function pickPhone(row) {
  const k = ['telefono', 'celular', 'phone', 'numero', 'whatsapp', 'tel'].find((x) => row[x] !== undefined)
  return k ? normalizePhone(row[k]) : null
}

export function downloadCsvTemplate(variables = []) {
  const cols = ['telefono', 'nombre', ...variables.filter((v) => v !== 'nombre')]
  const blob = new Blob([cols.join(',') + '\n'], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'plantilla_destinatarios.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export const fmtUsd = (n) => '$ ' + Number(n || 0).toLocaleString('es-PY', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
export const fmtInt = (n) => Number(n || 0).toLocaleString('es-PY')
export const fmtDate = (d) => (d ? new Date(d).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export async function chunked(items, size, fn) {
  for (let i = 0; i < items.length; i += size) await fn(items.slice(i, i + size))
}

/** Mensaje legible de un error de supabase.functions.invoke */
export async function functionError(error) {
  try {
    const body = await error.context.json()
    return body.error || error.message
  } catch {
    return error.message
  }
}
