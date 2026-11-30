/** Deja, para cada país y categoría, la tarifa vigente hoy (la de `valid_from` más reciente que no sea futura). */
export function currentRates(rows, today = new Date().toISOString().slice(0, 10)) {
  const best = {}
  for (const r of rows) {
    if (r.valid_from > today) continue
    const k = r.country + '|' + r.category
    if (!best[k] || r.valid_from > best[k].valid_from) best[k] = r
  }
  return Object.fromEntries(Object.entries(best).map(([k, r]) => [k, Number(r.price_usd)]))
}

/**
 * Costo estimado = mensajes entregados × tarifa del país y categoría.
 * Meta cobra por mensaje entregado, así que se aplica la tasa de entrega.
 * `freeService` descuenta mensajes de servicio gratis por mes y número (se reparte en el orden de las líneas).
 */
export function simulate(lines, table, deliveryPct = 100, freeService = 0) {
  const d = Math.max(0, Math.min(100, Number(deliveryPct) || 0)) / 100
  let freeLeft = Math.max(0, Number(freeService) || 0)
  const out = { lines: [], total: 0, delivered: 0, byArea: {}, byCategory: {}, missing: false }
  for (const l of lines) {
    const delivered = (Number(l.qty) || 0) * d
    const rate = table[l.country + '|' + l.category]
    if (rate === undefined) out.missing = true
    let billable = delivered
    if (l.category === 'service' && freeLeft > 0) {
      const used = Math.min(freeLeft, delivered)
      billable = delivered - used
      freeLeft -= used
    }
    const cost = billable * (rate || 0)
    out.lines.push({ id: l.id, delivered, rate, cost, noRate: rate === undefined })
    out.total += cost
    out.delivered += delivered
    out.byArea[l.area] = (out.byArea[l.area] || 0) + cost
    out.byCategory[l.category] = (out.byCategory[l.category] || 0) + cost
  }
  return out
}
