import { useEffect, useRef } from 'react'
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { formatMoney } from '../utils/money.js'

/** Local development cart. Only rendered in mock mode. */
export function MockCartDrawer({ open, cart, money, onClose, onSetQuantity, onClear }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    panelRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const lines = cart?.lines ?? []
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0)

  return (
    <div className="ex-drawer" role="dialog" aria-modal="true" aria-labelledby="ex-drawer-title">
      <button type="button" className="ex-drawer__scrim" aria-label="Close cart" onClick={onClose} tabIndex={-1} />
      <div className="ex-drawer__panel" ref={panelRef} tabIndex={-1}>
        <div className="ex-drawer__head">
          <div>
            <h2 id="ex-drawer-title" className="ex-drawer__title">Mock cart</h2>
            <p className="ex-drawer__sub">Local development: not connected to Shopify checkout.</p>
          </div>
          <button type="button" className="ex-icon-btn" onClick={onClose} aria-label="Close cart">
            <X size={18} strokeWidth={1.7} />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="ex-drawer__empty">
            <ShoppingBag size={26} strokeWidth={1.3} />
            <p>Your mock cart is empty.</p>
          </div>
        ) : (
          <ul className="ex-drawer__lines">
            {lines.map((line) => (
              <li key={line.key} className="ex-line">
                <div className="ex-line__info">
                  <p className="ex-line__title">EXPANDY Shower Curtain Liner System</p>
                  <p className="ex-line__meta">
                    {line.summary?.color} · {line.summary?.curtainStyle}
                    {line.summary?.pattern && line.summary.pattern !== 'None' ? ` · ${line.summary.pattern}` : ''}
                  </p>
                  <p className="ex-line__variant">Variant {line.variantId}</p>
                </div>
                <div className="ex-line__side">
                  <p className="ex-line__price">{formatMoney(line.price * line.quantity, money)}</p>
                  <div className="ex-qty">
                    <button
                      type="button"
                      onClick={() => onSetQuantity(line.key, line.quantity - 1)}
                      aria-label={line.quantity === 1 ? 'Remove item' : 'Decrease quantity'}
                    >
                      {line.quantity === 1 ? <Trash2 size={14} strokeWidth={1.7} /> : <Minus size={14} strokeWidth={1.8} />}
                    </button>
                    <span aria-label="Quantity">{line.quantity}</span>
                    <button type="button" onClick={() => onSetQuantity(line.key, line.quantity + 1)} aria-label="Increase quantity">
                      <Plus size={14} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && (
          <div className="ex-drawer__foot">
            <div className="ex-drawer__subtotal">
              <span>Subtotal</span>
              <span>{formatMoney(subtotal, money)}</span>
            </div>
            <button type="button" className="ex-btn ex-btn--secondary ex-btn--block" onClick={onClear}>
              Clear mock cart
            </button>
            <p className="ex-drawer__note">Checkout is only available inside the Shopify store.</p>
          </div>
        )}
      </div>
    </div>
  )
}
