import { ShoppingBag } from 'lucide-react'

export function Header({ mode, itemCount, onOpenCart, cartUrl }) {
  const label = itemCount ? `Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}` : 'Cart'
  const count = itemCount > 0 ? <span className="ex-cart-btn__count">{itemCount}</span> : null

  return (
    <header className="ex-header">
      <div className="ex-header__inner">
        <div className="ex-header__brand">
          <span className="ex-wordmark">EXPANDY</span>
          <span className="ex-header__divider" aria-hidden="true" />
          <span className="ex-header__label">3D Configurator</span>
        </div>
        <div className="ex-header__actions">
          {/* {mode === 'mock' && (
            <span className="ex-badge" title="Local development: mock product data and a local mock cart">
              Development · Mock cart
            </span>
          )} */}
          {mode === 'mock' ? (
            <button type="button" className="ex-icon-btn ex-cart-btn" onClick={onOpenCart} aria-label={label}>
              <ShoppingBag size={19} strokeWidth={1.6} />
              {count}
            </button>
          ) : (
            <a className="ex-icon-btn ex-cart-btn" href={cartUrl} aria-label={label}>
              <ShoppingBag size={19} strokeWidth={1.6} />
              {count}
            </a>
          )}
        </div>
      </div>
    </header>
  )
}
