import { useEffect } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { formatMoney } from '../utils/money.js'

/** Confirmation shown after a successful add (unless the theme's cart drawer opened instead). */
export function CartNotification({ notification, money, onDismiss, onViewCart }) {
  useEffect(() => {
    if (!notification) return
    const t = setTimeout(onDismiss, 7000)
    const onKey = (e) => e.key === 'Escape' && onDismiss()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [notification, onDismiss])

  if (!notification) return null
  const { summary, price, mode } = notification

  return (
    <div className="ex-toast" role="status" aria-live="polite" key={notification.id}>
      <div className="ex-toast__head">
        <CheckCircle2 size={18} strokeWidth={1.8} className="ex-toast__icon" />
        <p className="ex-toast__title">{mode === 'mock' ? 'Added to mock cart' : 'Added to your cart'}</p>
        <button type="button" className="ex-icon-btn ex-toast__close" onClick={onDismiss} aria-label="Dismiss">
          <X size={16} strokeWidth={1.8} />
        </button>
      </div>
      <div className="ex-toast__body">
        <p className="ex-toast__product">EXPANDY Shower Curtain Liner System</p>
        <p className="ex-toast__config">
          {summary.color} · {summary.curtainStyle}
          {summary.pattern !== 'None' ? ` · ${summary.pattern}` : ''}
        </p>
        <p className="ex-toast__price">{formatMoney(price, money)}</p>
        {mode === 'mock' && <p className="ex-toast__note">Local development only. Nothing was sent to Shopify.</p>}
      </div>
      <div className="ex-toast__actions">
        <button type="button" className="ex-btn ex-btn--secondary" onClick={onDismiss}>
          Continue
        </button>
        <button type="button" className="ex-btn ex-btn--primary" onClick={onViewCart}>
          View cart
        </button>
      </div>
    </div>
  )
}
