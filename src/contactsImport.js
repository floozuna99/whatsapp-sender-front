import { supabase } from './supabase.js'
import { chunked, pickPhone } from './lib.js'

const PREFIJOS = [['595', 'PY'], ['54', 'AR'], ['57', 'CO'], ['55', 'BR'], ['34', 'ES'], ['56', 'CL']]
const countryOf = (phone) => PREFIJOS.find(([p]) => phone.startsWith(p))?.[1] || 'PY'

/**
 * Carga contactos con consentimiento. Los que ya existen (y que el usuario puede ver) NO se modifican:
 * así nunca se reactiva a alguien que se dio de baja.
 * Devuelve { byPhone, added, failed } donde byPhone incluye también los contactos ya existentes.
 */
export async function importContacts(rows, { areaId, source }) {
  const failed = []
  const valid = new Map()
  for (const r of rows) {
    const phone = pickPhone(r)
    if (!phone) { failed.push({ phone: r.telefono || r.celular || r.phone || '(vacío)', reason: 'Número inválido' }); continue }
    if (!valid.has(phone)) valid.set(phone, r)
  }

  const phones = [...valid.keys()]
  const byPhone = new Map()
  await chunked(phones, 200, async (part) => {
    const { data } = await supabase.from('contacts').select('id, phone, nombre, opt_in, opted_out_at').in('phone', part)
    ;(data || []).forEach((c) => byPhone.set(c.phone, c))
  })

  const now = new Date().toISOString()
  const nuevos = phones.filter((p) => !byPhone.has(p)).map((p) => ({
    phone: p, nombre: valid.get(p).nombre || null, area_id: areaId, country: countryOf(p),
    opt_in: true, opt_in_at: now, opt_in_source: source,
  }))

  let added = 0
  await chunked(nuevos, 300, async (part) => {
    const { data, error } = await supabase.from('contacts').insert(part).select('id, phone, nombre, opt_in, opted_out_at')
    if (!error) { added += part.length; data.forEach((c) => byPhone.set(c.phone, c)); return }
    for (const row of part) { // si falla el lote, probamos de a uno para informar cuál falló
      const one = await supabase.from('contacts').insert(row).select('id, phone, nombre, opt_in, opted_out_at').single()
      if (one.error) failed.push({ phone: row.phone, reason: one.error.code === '23505' ? 'Ya existe en otra área' : one.error.message })
      else { added++; byPhone.set(row.phone, one.data) }
    }
  })

  return { byPhone, valid, added, failed }
}
