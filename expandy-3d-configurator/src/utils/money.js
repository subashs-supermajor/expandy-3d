const formatters = new Map()

/** Formats an amount in cents, e.g. 5750 -> "$57.50". */
export function formatMoney(cents, { currency = 'USD', locale = 'en-US' } = {}) {
  if (!Number.isFinite(cents)) return '—'
  const key = `${locale}|${currency}`
  if (!formatters.has(key)) {
    formatters.set(key, new Intl.NumberFormat(locale, { style: 'currency', currency }))
  }
  return formatters.get(key).format(cents / 100)
}
