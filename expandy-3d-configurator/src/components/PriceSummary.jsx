import { AlertCircle } from 'lucide-react'

/** The Shopify variant the configuration maps to (or why there is none). */
export function PriceSummary({ resolution, summary }) {
  const variant = resolution.variant
  const ok = resolution.status === 'ok'
  const title =
    variant?.title ??
    (resolution.expected.length
      ? resolution.expected.map((e) => e.value).join(' / ')
      : [summary.color, summary.curtainStyle, summary.pattern].join(' / '))

  return (
    <div className="ex-summary">
      <dl className="ex-variant">
        <div>
          <dt>Variant</dt>
          <dd className="ex-variant__title">{title}</dd>
        </div>
        <div>
          <dt>SKU</dt>
          <dd className="ex-variant__code">{variant?.sku ?? '—'}</dd>
        </div>
        <div>
          <dt>Variant ID</dt>
          <dd className="ex-variant__code">{variant ? String(variant.id) : '—'}</dd>
        </div>
      </dl>

      {!ok && (
        <div className="ex-alert" role="alert">
          <AlertCircle size={16} strokeWidth={1.8} />
          <div>
            <p>{resolution.message}</p>
            {resolution.expected.length > 0 && (
              <p className="ex-alert__detail">
                Looked for: {resolution.expected.map((e) => `${e.name}: ${e.value}`).join(' · ')}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
