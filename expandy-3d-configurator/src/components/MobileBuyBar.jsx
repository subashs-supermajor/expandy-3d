import { useEffect, useState } from 'react'
import { formatMoney } from '../utils/money.js'
import { AddToCart } from './AddToCart.jsx'

/**
 * Sticky price + Add to Cart bar on small screens, shown while the main
 * Add to Cart button is out of view.
 */
export function MobileBuyBar({ targetRef, price, money, summary, status, disabled, onAdd, mode }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = targetRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      // Show only while the main button is below the viewport, not after scrolling past it.
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top > 0)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [targetRef])

  return (
    <div className={`ex-buybar${visible ? ' is-visible' : ''}`} aria-hidden={!visible}>
      <div className="ex-buybar__info">
        <span className="ex-buybar__price">{formatMoney(price, money)}</span>
        <span className="ex-buybar__config">
          {summary.color} · {summary.curtainStyle}
        </span>
      </div>
      <AddToCart compact status={status} disabled={disabled} price={price} money={money} mode={mode} onAdd={onAdd} />
    </div>
  )
}
